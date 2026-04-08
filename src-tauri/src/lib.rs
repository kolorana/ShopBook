use sqlx::postgres::{PgPool, PgPoolOptions};
use chrono::{NaiveDate, DateTime, Utc};
use tauri::Manager;

// Объявляем модуль команд
mod commands;

// Определение структур
#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct Author {
    pub id_author: i64,
    pub name: String,
    pub second_name: String,
    pub middle_name: Option<String>,
    pub country: Option<String>,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct Publishing {
    pub id_publishing: i64,
    pub name: String,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct Genre {
    pub id_genre: i64,
    pub name: String,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct Collection {
    pub id_collection: i64,
    pub name: String,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct Role {
    pub id_role: i64,
    pub name: String,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct Supplier {
    pub id_supplier: i64,
    pub name: String,
    pub phone: String,
    pub address: Option<String>,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct Employee {
    pub id_employee: i64,
    pub name: String,
    pub id_role: i64,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct Customer {
    pub id_customer: i64,
    pub full_name: String,
    pub phone: Option<String>,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct Book {
    pub id_book: i64,
    pub name: String,
    pub year: i32,
    pub id_publishing: i64,
    pub price: rust_decimal::Decimal,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct AuthorBook {
    pub author_id: i64,
    pub book_id: i64,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct BookCollection {
    pub collection_id: i64,
    pub book_id: i64,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct BookGenre {
    pub book_id: i64,
    pub genre_id: i64,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct Stock {
    pub id_stock: i64,
    pub id_book: i64,
    pub quantity: i64,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct Supply {
    pub id_supply: i64,
    pub date: NaiveDate,
    pub id_supplier: i64,
    pub id_employee: i64,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct SupplyItem {
    pub id_supply_item: i64,
    pub id_supply: i64,
    pub id_book: i64,
    pub quantity: i64,
    pub purchase_price: rust_decimal::Decimal,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct Receipt {
    pub id_receipt: i64,
    pub date: NaiveDate,
    pub id_employee: i64,
    pub id_customer: i64,
    pub total_sum: rust_decimal::Decimal,
    pub payment_type: String,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct ReceiptItem {
    pub id_receipt_item: i64,
    pub id_receipt: i64,
    pub id_book: i64,
    pub quantity: i64,
    pub price_at_moment: rust_decimal::Decimal,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct AppUser {
    pub id_app_user: i64,
    pub username: String,
    pub email: String,
    pub password_hash: String,
    pub id_role: i64,
    pub id_customer: Option<i64>,
    pub id_employee: Option<i64>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub last_login_at: Option<DateTime<Utc>>,
    pub created_by: Option<i64>,
}

#[derive(Debug, serde::Serialize, Clone)]
pub struct AuthResponse {
    pub id: i64,
    pub username: String,
    pub email: String,
    pub role_id: i64,
    pub is_active: bool,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct BookFullInfo {
   pub id_book: i64,
    pub name: String,
    pub year: i32,
    pub price: rust_decimal::Decimal,
    pub publishing_name: String,
    pub authors: String,
    pub genres: String, 
}

pub struct AppState {
    pub db: PgPool,
}

pub async fn connect_db() -> Result<PgPool, String> {
    let db_url = "postgres://miko:222@localhost/library_store";
    
    PgPoolOptions::new()
        .max_connections(5)
        .connect(db_url)
        .await
        .map_err(|e| format!("Ошибка подключения к базе данных: {}", e))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            tauri::async_runtime::block_on(async {
                let db = connect_db().await.expect("Failed to connect to database");
                app.manage(AppState { db });
                Ok(())
            })
        })
        .invoke_handler(tauri::generate_handler![
            commands::auth_login_v1,  
            commands::auth_register_v1,
            commands::get_books_full_info,
            commands::search_all,
            commands::get_all_genres,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}