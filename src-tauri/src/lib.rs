#[cfg(target_os = "macos")]
use tauri::menu::{Menu, MenuItem, MenuItemKind};
use tauri::{Emitter, Manager};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_sql::{Migration, MigrationKind};

const DATABASE: &str = "sqlite:subscriptions.db";

pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(
                    DATABASE,
                    vec![
                        Migration {
                            version: 1,
                            description: "create subscriptions",
                            sql: include_str!("../migrations/0001_init.sql"),
                            kind: MigrationKind::Up,
                        },
                        Migration {
                            version: 2,
                            description: "remove token quota columns",
                            sql: include_str!("../migrations/0002_remove_token_quota.sql"),
                            kind: MigrationKind::Up,
                        },
                        Migration {
                            version: 3,
                            description: "add subscription lifecycle and reminders",
                            sql: include_str!("../migrations/0003_lifecycle_and_reminders.sql"),
                            kind: MigrationKind::Up,
                        },
                    ],
                )
                .build(),
        )
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            let handle = app.handle().clone();
            let _ = app.notification().on_action(move |action| {
                if let Some(window) = handle.get_webview_window("main") {
                    let _ = window.unminimize();
                    let _ = window.show();
                    let _ = window.set_focus();
                }
                if let Some(sub_id) = action
                    .notification()
                    .and_then(|notification| notification.extra().get("subscriptionId"))
                    .and_then(|value| value.as_str())
                {
                    let _ = handle.emit("notification:open-subscription", sub_id);
                }
            });
            Ok(())
        });

    #[cfg(target_os = "macos")]
    let builder = builder
        .menu(|app| {
            let menu = Menu::default(app)?;
            if let Some(MenuItemKind::Submenu(file)) = menu.items()?.into_iter().find(|item| {
                matches!(item, MenuItemKind::Submenu(submenu) if submenu.text().is_ok_and(|text| text == "File"))
            }) {
                let settings = MenuItem::with_id(
                    app,
                    "open-settings",
                    "提醒设置",
                    true,
                    Some("Cmd+,"),
                )?;
                let add = MenuItem::with_id(
                    app,
                    "new-subscription",
                    "新增订阅",
                    true,
                    Some("Cmd+N"),
                )?;
                file.prepend(&settings)?;
                file.prepend(&add)?;
            }
            Ok(menu)
        })
        .on_menu_event(|app, event| {
            if event.id() == "new-subscription" {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
                let _ = app.emit("menu:new-subscription", ());
            } else if event.id() == "open-settings" {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
                let _ = app.emit("menu:open-settings", ());
            }
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        });

    builder
        .build(tauri::generate_context!())
        .expect("failed to initialize Renewbook")
        .run(|app, event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = event {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
        });
}
