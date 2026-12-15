use serde::Deserialize;
use sqlx::SqlitePool;

use crate::complex::preference::{validate, validate_legacy};
use crate::implementation::coordinator::{translator_preference_migration, undo_migration};
use crate::model::preference::{
    ApplicationPreference, LegacyPreference, Shortcut, SpecialCharacter,
};
use crate::result::{AppError, AppResult};

#[derive(Deserialize)]
#[serde(rename_all = "snake_case")]
enum LegacyTheme {
    System,
    Light,
    Dark,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ThemedPreference {
    #[serde(rename = "theme")]
    _theme: LegacyTheme,
    shortcut: Vec<Shortcut>,
    special_character: Vec<SpecialCharacter>,
    relocation_enabled: bool,
    marker_opacity: f64,
}

fn parse_legacy(payload: &str) -> AppResult<LegacyPreference> {
    if let Ok(legacy) = serde_json::from_str::<LegacyPreference>(payload) {
        return Ok(legacy);
    }

    let themed: ThemedPreference =
        serde_json::from_str(payload).map_err(|_| AppError::RecoveryRequired)?;

    Ok(LegacyPreference {
        shortcut: themed.shortcut,
        special_character: themed.special_character,
        relocation_enabled: themed.relocation_enabled,
        marker_opacity: themed.marker_opacity,
    })
}

/// # Errors
/// Validates the complete old preference before a migration removes its theme.
pub async fn preflight(pool: &SqlitePool) -> AppResult<()> {
    let exists = sqlx::query_scalar!(
        "SELECT COUNT(*) AS \"count!: i64\" FROM sqlite_schema WHERE type = 'table' AND name = 'application_preference'"
    ).fetch_one(pool).await?;

    if exists == 0 {
        return Ok(());
    }

    let payload =
        sqlx::query_scalar!("SELECT payload FROM application_preference WHERE singleton = 1")
            .fetch_optional(pool)
            .await?;

    let Some(payload) = payload else {
        return Ok(());
    };

    if translator_preference_migration::completed(pool).await? {
        let preference: ApplicationPreference =
            serde_json::from_str(&payload).map_err(|_| AppError::RecoveryRequired)?;

        return validate(&preference).map_err(|_| AppError::RecoveryRequired);
    }

    let legacy = parse_legacy(&payload)?;

    if undo_migration::completed(pool).await? {
        return translator_preference_migration::validate_legacy_translator(&legacy);
    }

    validate_legacy(&legacy, false).map_err(|_| AppError::RecoveryRequired)
}
