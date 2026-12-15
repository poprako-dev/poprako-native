use std::error::Error;
use std::path::PathBuf;

use sqlx::SqlitePool;
use sqlx::sqlite::SqliteConnectOptions;

use crate::implementation::coordinator::preference_migration_test::{
    database_before_shortcuts, legacy_from_current,
};
use crate::implementation::coordinator::{database, translator_preference_migration};
use crate::model::preference::{
    ApplicationPreference, LegacyPreference, ProofreadPreviewVisibility, ShortcutAction,
    ShortcutBinding, ShortcutScope,
};

fn post_undo_legacy() -> LegacyPreference {
    let mut preference = legacy_from_current(&ApplicationPreference::default());

    preference
        .shortcut
        .retain(|item| item.action != ShortcutAction::CopyFromTranslation);

    preference
}

async fn pre_translator(
    preference: &LegacyPreference,
) -> Result<(PathBuf, PathBuf), Box<dyn Error>> {
    let (directory, path) =
        database_before_shortcuts(&serde_json::to_string(preference)?, true).await?;

    let pool = SqlitePool::connect_with(SqliteConnectOptions::new().filename(&path)).await?;

    sqlx::migrate!("./migration").run(&pool).await?;

    sqlx::raw_sql(
        "INSERT INTO application_preference_upgrade (name) VALUES ('web_shortcuts'), ('undo_shortcut');",
    )
    .execute(&pool)
    .await?;

    pool.close().await;

    Ok((directory, path))
}

async fn read(pool: &SqlitePool) -> Result<ApplicationPreference, Box<dyn Error>> {
    let payload =
        sqlx::query_scalar!("SELECT payload FROM application_preference WHERE singleton = 1")
            .fetch_one(pool)
            .await?;

    Ok(serde_json::from_str(&payload)?)
}

async fn read_legacy(pool: &SqlitePool) -> Result<LegacyPreference, Box<dyn Error>> {
    let payload =
        sqlx::query_scalar!("SELECT payload FROM application_preference WHERE singleton = 1")
            .fetch_one(pool)
            .await?;

    Ok(serde_json::from_str(&payload)?)
}

async fn write_legacy(
    pool: &SqlitePool,
    preference: &LegacyPreference,
) -> Result<(), Box<dyn Error>> {
    let payload = serde_json::to_string(preference)?;

    sqlx::query!(
        "UPDATE application_preference SET payload = ? WHERE singleton = 1",
        payload
    )
    .execute(pool)
    .await?;

    Ok(())
}

#[tokio::test]
async fn translator_preferences_migrate_once_and_preserve_custom_settings()
-> Result<(), Box<dyn Error>> {
    let mut original = post_undo_legacy();

    original.relocation_enabled = true;

    original.marker_opacity = 0.35;

    original.special_character.reverse();

    let (directory, path) = pre_translator(&original).await?;

    let pool = database::open(&path).await?;

    let saved = read(&pool).await?;

    assert!(saved.auto_focus_on_create);

    assert_eq!(
        saved.proofread_preview_visibility,
        ProofreadPreviewVisibility::Visible
    );

    assert_eq!(saved.special_character, original.special_character);

    assert_eq!(saved.relocation_enabled, original.relocation_enabled);

    assert_eq!(
        saved.marker_opacity.to_bits(),
        original.marker_opacity.to_bits()
    );

    let copy_position = saved
        .shortcut
        .iter()
        .position(|item| item.action == ShortcutAction::CopyFromTranslation)
        .ok_or("missing copy shortcut")?;

    assert_eq!(
        saved.shortcut[copy_position - 1].action,
        ShortcutAction::ToggleProofreadPreview
    );

    assert_eq!(
        saved.shortcut[copy_position].binding,
        ShortcutBinding::Chord {
            key: "KeyE".to_owned(),
            control: true,
            meta: false,
            alt: false,
            shift: false,
            scope: ShortcutScope::Editor,
        }
    );

    let mut retained = saved.shortcut.clone();

    retained.remove(copy_position);

    assert_eq!(retained, original.shortcut);

    pool.close().await;

    let reopened = database::open(&path).await?;

    assert_eq!(read(&reopened).await?, saved);

    reopened.close().await;

    std::fs::remove_dir_all(directory)?;

    Ok(())
}

#[tokio::test]
async fn custom_copy_conflict_keeps_existing_binding_and_unbinds_new_action()
-> Result<(), Box<dyn Error>> {
    let mut original = post_undo_legacy();

    let save_binding = ShortcutBinding::Chord {
        key: "KeyE".to_owned(),
        control: true,
        meta: false,
        alt: false,
        shift: false,
        scope: ShortcutScope::Editor,
    };

    let Some(save) = original
        .shortcut
        .iter_mut()
        .find(|item| item.action == ShortcutAction::Save)
    else {
        return Err("missing save shortcut".into());
    };

    save.binding = save_binding.clone();

    let (directory, path) = pre_translator(&original).await?;

    let pool = database::open(&path).await?;

    let saved = read(&pool).await?;

    assert_eq!(
        saved
            .shortcut
            .iter()
            .find(|item| item.action == ShortcutAction::Save)
            .map(|item| item.binding.clone()),
        Some(save_binding)
    );

    assert_eq!(
        saved
            .shortcut
            .iter()
            .find(|item| item.action == ShortcutAction::CopyFromTranslation)
            .map(|item| item.binding.clone()),
        Some(ShortcutBinding::Unbound)
    );

    pool.close().await;

    std::fs::remove_dir_all(directory)?;

    Ok(())
}

#[tokio::test]
async fn translator_migration_rolls_back_payload_when_marker_fails() -> Result<(), Box<dyn Error>> {
    let original = post_undo_legacy();

    let (directory, path) = pre_translator(&original).await?;

    let pool = SqlitePool::connect_with(SqliteConnectOptions::new().filename(&path)).await?;

    sqlx::raw_sql("CREATE TRIGGER fail_translator BEFORE INSERT ON application_preference_upgrade WHEN NEW.name = 'translator_preferences' BEGIN SELECT RAISE(ABORT, 'injected failure'); END;").execute(&pool).await?;

    assert!(database::open(&path).await.is_err());

    assert_eq!(read_legacy(&pool).await?, original);

    assert!(!translator_preference_migration::completed(&pool).await?);

    sqlx::raw_sql("DROP TRIGGER fail_translator")
        .execute(&pool)
        .await?;

    pool.close().await;

    let reopened = database::open(&path).await?;

    assert_eq!(read(&reopened).await?, ApplicationPreference::default());

    reopened.close().await;

    std::fs::remove_dir_all(directory)?;

    Ok(())
}

#[tokio::test]
async fn translator_migration_rejects_incomplete_duplicate_or_current_legacy_payloads()
-> Result<(), Box<dyn Error>> {
    let original = post_undo_legacy();

    let (directory, path) = pre_translator(&original).await?;

    let pool = SqlitePool::connect_with(SqliteConnectOptions::new().filename(&path)).await?;

    let mut missing = original.clone();

    missing.shortcut.pop();

    let mut duplicate = original.clone();

    duplicate.shortcut[1] = duplicate.shortcut[0].clone();

    let mut already_current = original.clone();

    already_current
        .shortcut
        .push(ApplicationPreference::default().shortcut[4].clone());

    for invalid in [missing, duplicate, already_current] {
        write_legacy(&pool, &invalid).await?;

        assert!(database::open(&path).await.is_err());

        assert_eq!(read_legacy(&pool).await?, invalid);
    }

    write_legacy(&pool, &original).await?;

    let migrated = database::open(&path).await?;

    let saved = read(&migrated).await?;

    let payload = serde_json::to_string(&saved)?;

    let missing_field = payload.replace(",\"auto_focus_on_create\":true", "");

    assert_ne!(missing_field, payload);

    sqlx::raw_sql("DROP TRIGGER IF EXISTS fail_translator")
        .execute(&migrated)
        .await?;

    sqlx::query!(
        "UPDATE application_preference SET payload = ? WHERE singleton = 1",
        missing_field
    )
    .execute(&migrated)
    .await?;

    migrated.close().await;

    assert!(database::open(&path).await.is_err());

    pool.close().await;

    std::fs::remove_dir_all(directory)?;

    Ok(())
}
