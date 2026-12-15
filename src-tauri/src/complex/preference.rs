use std::collections::HashSet;

use crate::model::preference::{
    ApplicationPreference, LegacyPreference, Shortcut, ShortcutAction, ShortcutBinding,
    SpecialCharacter,
};
use crate::result::{AppError, AppResult};
use crate::value::validation::validate_id;

#[must_use]
pub fn bindings_conflict(left: &ShortcutBinding, right: &ShortcutBinding) -> bool {
    let (
        ShortcutBinding::Chord {
            key: left_key,
            control: left_control,
            meta: left_meta,
            alt: left_alt,
            shift: left_shift,
            ..
        },
        ShortcutBinding::Chord {
            key: right_key,
            control: right_control,
            meta: right_meta,
            alt: right_alt,
            shift: right_shift,
            ..
        },
    ) = (left, right)
    else {
        return false;
    };

    left_key == right_key
        && left_control == right_control
        && left_meta == right_meta
        && left_alt == right_alt
        && left_shift == right_shift
}

fn validate_values(marker_opacity: f64, special_character: &[SpecialCharacter]) -> AppResult<()> {
    if !marker_opacity.is_finite() || marker_opacity <= 0.0 || marker_opacity > 1.0 {
        return Err(AppError::InvalidInput);
    }

    let mut ids = HashSet::new();

    for character in special_character {
        if character.text.trim().is_empty() || !ids.insert(&character.id) {
            return Err(AppError::InvalidInput);
        }

        if !matches!(
            character.id.as_str(),
            "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10"
        ) {
            validate_id(&character.id)?;
        }
    }

    Ok(())
}

fn validate_shortcuts(shortcut: &[Shortcut], expected: &[ShortcutAction]) -> AppResult<()> {
    if shortcut.len() != expected.len() {
        return Err(AppError::InvalidInput);
    }

    for action in expected {
        if shortcut
            .iter()
            .filter(|item| item.action == *action)
            .count()
            != 1
        {
            return Err(AppError::InvalidInput);
        }
    }

    for (index, item) in shortcut.iter().enumerate() {
        if let ShortcutBinding::Chord { key, .. } = &item.binding {
            if key.trim().is_empty() || key.len() > 64 {
                return Err(AppError::InvalidInput);
            }

            if shortcut[..index]
                .iter()
                .any(|previous| bindings_conflict(&previous.binding, &item.binding))
            {
                return Err(AppError::Conflict);
            }
        }
    }

    Ok(())
}

/// # Errors
/// Rejects invalid legacy values or shortcuts outside the expected migration stage.
pub fn validate_legacy(preference: &LegacyPreference, include_undo: bool) -> AppResult<()> {
    validate_values(preference.marker_opacity, &preference.special_character)?;

    let expected: Vec<_> = ApplicationPreference::default()
        .shortcut
        .into_iter()
        .filter_map(|item| match item.action {
            ShortcutAction::CopyFromTranslation => None,
            ShortcutAction::Undo if !include_undo => None,
            action => Some(action),
        })
        .collect();

    validate_shortcuts(&preference.shortcut, &expected)
}

/// # Errors
/// Rejects invalid preference values and conflicting shortcuts.
pub fn validate(preference: &ApplicationPreference) -> AppResult<()> {
    validate_values(preference.marker_opacity, &preference.special_character)?;

    let expected: Vec<_> = ApplicationPreference::default()
        .shortcut
        .into_iter()
        .map(|item| item.action)
        .collect();

    validate_shortcuts(&preference.shortcut, &expected)
}
