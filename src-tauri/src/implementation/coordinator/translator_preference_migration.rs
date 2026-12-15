use sqlx::SqlitePool;

use crate::complex::preference::{bindings_conflict, validate, validate_legacy};
use crate::model::preference::{
    ApplicationPreference, LegacyPreference, ProofreadPreviewVisibility, ShortcutAction,
    ShortcutBinding, copy_from_translation_shortcut,
};
use crate::result::{AppError, AppResult};

/// # Errors
/// Validates the exact post-undo action set before adding translator preferences.
pub fn validate_legacy_translator(preference: &LegacyPreference) -> AppResult<()> {
    if preference
        .shortcut
        .iter()
        .any(|item| item.action == ShortcutAction::CopyFromTranslation)
    {
        return Err(AppError::RecoveryRequired);
    }

    validate_legacy(preference, true).map_err(|_| AppError::RecoveryRequired)
}

/// # Errors
/// Reads the upgrade generation, including databases predating the upgrade ledger.
pub async fn completed(pool: &SqlitePool) -> AppResult<bool> {
    let exists = sqlx::query_scalar!("SELECT COUNT(*) AS \"count!: i64\" FROM sqlite_schema WHERE type = 'table' AND name = 'application_preference_upgrade'").fetch_one(pool).await?;

    if exists == 0 {
        return Ok(false);
    }

    let done = sqlx::query_scalar!("SELECT COUNT(*) AS \"count!: i64\" FROM application_preference_upgrade WHERE name = 'translator_preferences'").fetch_one(pool).await?;

    Ok(done > 0)
}

fn current_preference(legacy: LegacyPreference) -> ApplicationPreference {
    ApplicationPreference {
        shortcut: legacy.shortcut,
        special_character: legacy.special_character,
        relocation_enabled: legacy.relocation_enabled,
        marker_opacity: legacy.marker_opacity,
        auto_focus_on_create: true,
        proofread_preview_visibility: ProofreadPreviewVisibility::Visible,
    }
}

fn upgrade(preference: &mut ApplicationPreference) {
    let mut copy = copy_from_translation_shortcut();

    if preference
        .shortcut
        .iter()
        .any(|item| bindings_conflict(&item.binding, &copy.binding))
    {
        copy.binding = ShortcutBinding::Unbound;
    }

    let position = preference
        .shortcut
        .iter()
        .position(|item| item.action == ShortcutAction::ToggleProofreadPreview)
        .map_or(preference.shortcut.len(), |index| index + 1);

    preference.shortcut.insert(position, copy);
}

/// # Errors
/// Atomically adds translator preferences; existing custom bindings always win conflicts.
pub async fn run(pool: &SqlitePool) -> AppResult<()> {
    let mut transaction = pool.begin_with("BEGIN IMMEDIATE").await?;

    let done = sqlx::query_scalar!("SELECT COUNT(*) AS \"count!: i64\" FROM application_preference_upgrade WHERE name = 'translator_preferences'").fetch_one(&mut *transaction).await?;

    if done > 0 {
        transaction.rollback().await?;

        return Ok(());
    }

    let payload =
        sqlx::query_scalar!("SELECT payload FROM application_preference WHERE singleton = 1")
            .fetch_optional(&mut *transaction)
            .await?;

    if let Some(payload) = payload {
        let legacy: LegacyPreference =
            serde_json::from_str(&payload).map_err(|_| AppError::RecoveryRequired)?;

        validate_legacy_translator(&legacy)?;

        let mut preference = current_preference(legacy);

        upgrade(&mut preference);

        validate(&preference).map_err(|_| AppError::RecoveryRequired)?;

        let upgraded =
            serde_json::to_string(&preference).map_err(|_| AppError::RecoveryRequired)?;

        sqlx::query!(
            "UPDATE application_preference SET payload = ? WHERE singleton = 1",
            upgraded
        )
        .execute(&mut *transaction)
        .await?;
    }

    sqlx::query!(
        "INSERT INTO application_preference_upgrade (name) VALUES ('translator_preferences')"
    )
    .execute(&mut *transaction)
    .await?;

    transaction.commit().await?;

    Ok(())
}
