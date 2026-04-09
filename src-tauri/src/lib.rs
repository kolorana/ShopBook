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

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct StockWithBookInfo {
    pub id_stock: i64,
    pub id_book: i64,
    pub quantity: i64,
    pub book_name: String,
    pub price: rust_decimal::Decimal,
    pub authors: String,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct SupplyWithInfo {
    pub id_supply: i64,
    pub date: NaiveDate,
    pub id_supplier: i64,
    pub supplier_name: String,
    pub id_employee: i64,
    pub employee_name: String,
    pub items_count: Option<i64>,
    pub total_sum: Option<rust_decimal::Decimal>,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct SupplyItemWithInfo {
    pub id_supply_item: i64,
    pub id_supply: i64,
    pub id_book: i64,
    pub book_name: String,
    pub quantity: i64,
    pub purchase_price: rust_decimal::Decimal,
    pub total: rust_decimal::Decimal,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct ReceiptWithInfo {
    pub id_receipt: i64,
    pub date: NaiveDate,
    pub id_employee: i64,
    pub employee_name: String,
    pub id_customer: Option<i64>,
    pub customer_name: Option<String>,
    pub total_sum: rust_decimal::Decimal,
    pub payment_type: String,
    pub items_count: Option<i64>,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct ReceiptItemWithInfo {
    pub id_receipt_item: i64,
    pub id_receipt: i64,
    pub id_book: i64,
    pub book_name: String,
    pub quantity: i64,
    pub price_at_moment: rust_decimal::Decimal,
    pub total: rust_decimal::Decimal,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct CustomerWithStats {
    pub id_customer: i64,
    pub full_name: String,
    pub phone: Option<String>,
    pub orders_count: Option<i64>,
    pub total_spent: rust_decimal::Decimal,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct EmployeeWithRole {
    pub id_employee: i64,
    pub name: String,
    pub id_role: i64,
    pub role_name: String,
}

#[derive(Debug, serde::Serialize, Clone)]
pub struct DashboardStats {
    pub total_books: i64,
    pub total_sales: rust_decimal::Decimal,
    pub total_customers: i64,
    pub low_stock: i64,
}

#[derive(Debug, serde::Deserialize, Clone)]
pub struct CartItem {
    pub book_id: i64,
    pub quantity: i64,
    pub price: rust_decimal::Decimal,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct RoleInfo {
    pub id_role: i64,
    pub name: String,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct UserProfileInfo {
    pub id_app_user: i64,
    pub username: String,
    pub email: String,
    pub id_role: i64,
    pub role_name: String,
    pub id_customer: Option<i64>,
    pub full_name: Option<String>,
    pub phone: Option<String>,
    pub id_employee: Option<i64>,
    pub employee_name: Option<String>,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct UserProfileRaw {
    pub id_app_user: i64,
    pub username: String,
    pub email: String,
    pub id_role: i64,
    pub role_name: String,
    pub id_customer: Option<i64>,
    pub customer_name: Option<String>,
    pub customer_phone: Option<String>,
    pub id_employee: Option<i64>,
    pub employee_name: Option<String>,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct CartItemWithInfo {
    pub id_cart: i32,
    pub id_book: i32,
    pub quantity: i32,
    pub book_name: String,
    pub price: rust_decimal::Decimal,
    pub authors: String,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct BookForSale {
    pub id_book: i32,
    pub name: String,
    pub price: rust_decimal::Decimal,
    pub authors: String,
    pub stock_quantity: i64,
}

#[derive(Debug, serde::Deserialize, Clone)]
pub struct SaleItemInput {
    pub book_id: i32,
    pub quantity: i64,
    pub price: rust_decimal::Decimal,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct ReceiptInfo {
    pub id_receipt: i64,
    pub date: NaiveDate,
    pub total_sum: rust_decimal::Decimal,
    pub payment_type: String,
    pub employee_name: String,
    pub customer_name: String,
    pub customer_phone: Option<String>,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct ReceiptItemDetail {
    pub id_receipt_item: i64,
    pub book_name: String,
    pub quantity: i64,
    pub price_at_moment: rust_decimal::Decimal,
    pub total: rust_decimal::Decimal,
}

#[derive(Debug, serde::Serialize, Clone)]
pub struct ReceiptWithDetails {
    pub receipt: ReceiptInfo,
    pub items: Vec<ReceiptItemDetail>,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct SupplierInfo {
    pub id_supplier: i64,
    pub name: String,
    pub phone: String,
}

#[derive(Debug, serde::Deserialize, Clone)]
pub struct SupplyItemInput {
    pub book_id: i32,
    pub quantity: i64,
    pub purchase_price: rust_decimal::Decimal,
}

#[derive(Debug, serde::Serialize, Clone)]
pub struct SupplyWithDetails {
    pub id_supply: i64,
    pub date: NaiveDate,
    pub supplier_id: i64,
    pub employee_id: i64,
    pub items_count: i64,
}


// Добавьте в lib.rs

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct UserWithDetails {
    pub id_app_user: i64,
    pub username: String,
    pub email: String,
    pub id_role: i64,
    pub role_name: String,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub employee_name: Option<String>,
}

#[derive(Debug, sqlx::FromRow, serde::Serialize, Clone)]
pub struct EmployeeWithUser {
    pub id_employee: i64,
    pub name: String,
    pub id_role: i64,
    pub role_name: String,
    pub username: String,
    pub email: String,
}


#[derive(Debug, serde::Serialize, Clone)]
pub struct SalesByEmployee {
    pub employee_name: String,
    pub receipts_count: i64,
    pub total_sales: rust_decimal::Decimal,
    pub avg_check: rust_decimal::Decimal,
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
            commands::get_inventory,
            commands::get_supplies,
            commands::get_supply_items,
            commands::get_sales,
            commands::get_sale_items,
            commands::get_customers,
            commands::get_employees,
            commands::get_dashboard_stats,
            commands::add_to_cart,
            commands::checkout,
            commands::get_user_orders,
            commands::get_roles,
            commands::add_employee,
            commands::update_employee,
            commands::delete_employee,
            commands::get_employee_by_id,
            commands::get_user_profile,
            commands::update_user_profile,
            commands::get_cart,
            commands::add_to_cart_db,
            commands::update_cart_item,
            commands::remove_from_cart,
            commands::clear_cart,
            commands::get_books_for_sale,
            commands::create_sale,
            commands::get_suppliers,
            commands::create_supply,
            commands::create_employee_user,
            commands::update_employee_user,
            commands::get_employee_with_user,
            commands::get_sales_by_employee,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}