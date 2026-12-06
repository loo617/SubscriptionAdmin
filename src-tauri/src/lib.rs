#[cfg(target_os = "macos")]
use tauri::{
    Emitter, Manager,
    menu::{Menu, MenuItem, MenuItemKind},
};
use tauri_plugin_sql::{Migration, MigrationKind};

const DATABASE: &str = "sqlite:subscriptions.db";

pub fn run() {
    let builder = tauri::Builder::default().plugin(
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
                ],
            )
            .build(),
    );

    #[cfg(target_os = "macos")]
    let builder = builder
        .menu(|app| {
            let menu = Menu::default(app)?;
            if let Some(MenuItemKind::Submenu(file)) = menu.items()?.into_iter().find(|item| {
                matches!(item, MenuItemKind::Submenu(submenu) if submenu.text().is_ok_and(|text| text == "File"))
            }) {
                let add = MenuItem::with_id(
                    app,
                    "new-subscription",
                    "新增订阅",
                    true,
                    Some("Cmd+N"),
                )?;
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
