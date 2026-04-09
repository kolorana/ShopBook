use crate::{AppState, AuthResponse, AppUser, BookFullInfo, 
            StockWithBookInfo, SupplyWithInfo, SupplyItemWithInfo,
            ReceiptWithInfo, ReceiptItemWithInfo, CustomerWithStats,
            EmployeeWithRole, DashboardStats, CartItem, Receipt,
            RoleInfo, Employee, UserProfileInfo, UserProfileRaw, 
            CartItemWithInfo, BookForSale, SaleItemInput, ReceiptInfo,
            ReceiptItemDetail, ReceiptWithDetails, SupplierInfo,
            SupplyItemInput, SupplyWithDetails, Supply, EmployeeWithUser, SalesByEmployee};  // Добавлен Supply
use sqlx::{query, query_as, PgPool};
use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct LoginParams {
    #[serde(alias = "usernameOrEmail", alias = "username_or_email")]
    username_or_email: String,
    password: String,
}





//*вход */
#[tauri::command]
pub async fn auth_login_v1(
    params: LoginParams,
    state: tauri::State<'_, AppState>,
) -> Result<AuthResponse, String> {
    
    let user: Option<AppUser> = query_as::<_, AppUser>(
        "SELECT * FROM app_user WHERE (username = $1 OR email = $1) AND is_active = true"
    )
    .bind(&params.username_or_email)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| format!("Ошибка поиска пользователя: {}", e))?;
    
    let user = match user {
        Some(u) => u,
        None => return Err("Пользователь не найден или заблокирован".to_string()),
    };
    
    
    if params.password != user.password_hash {
        return Err("Неверный пароль".to_string());
    }
    
    query("UPDATE app_user SET last_login_at = NOW() WHERE id_app_user = $1")
        .bind(user.id_app_user)
        .execute(&state.db)
        .await
        .map_err(|e| format!("Ошибка обновления времени входа: {}", e))?;
    
    Ok(AuthResponse {
        id: user.id_app_user,
        username: user.username,
        email: user.email,
        role_id: user.id_role,
        is_active: user.is_active,
    })
}







//*регистрация */
#[tauri::command]
pub async fn auth_register_v1(
    username: String,
    email: String,
    password: String,
    state: tauri::State<'_, AppState>,
) -> Result<String, String> {
    
    let exists: Option<(i64,)> = query_as(
        "SELECT id_app_user FROM app_user WHERE username = $1 OR email = $2"
    )
    .bind(&username)
    .bind(&email)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| format!("Ошибка проверки пользователя: {}", e))?;

    if exists.is_some() {
        return Err("Пользователь с таким логином или email уже существует".to_string());
    }

    const DEFAULT_ROLE_ID: i64 = 3; 

    let mut tx = state.db.begin().await
        .map_err(|e| format!("Ошибка начала транзакции: {}", e))?;

    let customer_id: (i64,) = sqlx::query_as(
        "INSERT INTO customer (full_name, phone) 
         VALUES ($1, NULL) 
         RETURNING id_customer"
    )
    .bind(&username)   
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| format!("Ошибка создания профиля клиента: {}", e))?;

    
    let result = sqlx::query(
        "INSERT INTO app_user 
         (username, email, password_hash, id_role, id_customer, id_employee, is_active, created_at)
         VALUES ($1, $2, $3, $4, $5, NULL, true, $6)"
    )
    .bind(&username.trim())
    .bind(&email.trim().to_lowercase())
    .bind(&password)                    
    .bind(DEFAULT_ROLE_ID)
    .bind(customer_id.0)                
    .bind(chrono::Utc::now())
    .execute(&mut *tx)
    .await
    .map_err(|e| format!("Ошибка создания пользователя: {}", e))?;

    tx.commit().await
        .map_err(|e| format!("Ошибка коммита транзакции: {}", e))?;

    if result.rows_affected() == 1 {
        Ok("Регистрация прошла успешно! Теперь вы можете войти.".to_string())
    } else {
        Err("Не удалось создать пользователя".to_string())
    }
}









//* работа с выводом информации в таблицу */
#[tauri::command]
pub async fn get_books_full_info(state: tauri::State<'_, AppState>) -> Result<Vec<BookFullInfo>, String> {
    let books = sqlx::query_as::<_, BookFullInfo>(
        r#"
        SELECT 
            b.id_book,
            b.name,
            b.year,
            b.price,
            COALESCE(p.name, 'Неизвестно') as publishing_name,
            COALESCE(
                string_agg(DISTINCT a.name || ' ' || a.second_name, ', '),
                'Нет авторов'
            ) as authors,
            COALESCE(
                string_agg(DISTINCT g.name, ', '),
                'Нет жанров'
            ) as genres
        FROM book b
        LEFT JOIN publishing p ON b.id_publishing = p.id_publishing
        LEFT JOIN author_book ab ON b.id_book = ab.book_id
        LEFT JOIN author a ON ab.author_id = a.id_author
        LEFT JOIN book_genre bg ON b.id_book = bg.book_id
        LEFT JOIN genre g ON bg.genre_id = g.id_genre
        GROUP BY b.id_book, b.name, b.year, b.price, p.name
        ORDER BY b.id_book
        "#
    )
    .fetch_all(&state.db)
    .await
    .map_err(|e| format!("Ошибка получения информации о книгах: {}", e))?;
    
    Ok(books)
}







//* поиск с фильтрацией */
#[tauri::command]
pub async fn search_all(
    state: tauri::State<'_, AppState>, 
    search_query: String,
    search_by: Option<String>,
    min_price: Option<rust_decimal::Decimal>,
    max_price: Option<rust_decimal::Decimal>,
    genre: Option<String>,
) -> Result<Vec<BookFullInfo>, String> {
    
    // Базовый SQL запрос
    let mut query = String::from(
        r#"
        SELECT 
            b.id_book,

            b.name,
            b.year,
            b.price,
            COALESCE(p.name, 'Неизвестно') as publishing_name,
            COALESCE(
                STRING_AGG(DISTINCT CONCAT(a.name, ' ', a.second_name, ' ', COALESCE(a.middle_name, '')), ', '),
                'Нет авторов'
            ) as authors,
            COALESCE(
                STRING_AGG(DISTINCT g.name, ', '),
                'Нет жанров'
            ) as genres
        FROM book b
        LEFT JOIN publishing p ON b.id_publishing = p.id_publishing
        LEFT JOIN author_book ba ON b.id_book = ba.book_id
        LEFT JOIN author a ON ba.author_id = a.id_author
        LEFT JOIN book_genre bg ON b.id_book = bg.book_id
        LEFT JOIN genre g ON bg.genre_id = g.id_genre
        WHERE 1=1
        "#
    );
    
    // Текстовый поиск
    if !search_query.is_empty() {
        let text_condition = match search_by.as_deref() {
            Some("name") => format!(" AND b.name ILIKE '%{}%'", search_query.replace('\'', "''")),
            Some("author") => format!(" AND CONCAT(a.name, ' ', a.second_name, ' ', COALESCE(a.middle_name, '')) ILIKE '%{}%'", search_query.replace('\'', "''")),
            Some("year") => format!(" AND CAST(b.year AS TEXT) ILIKE '%{}%'", search_query.replace('\'', "''")),
            Some("publisher") => format!(" AND p.name ILIKE '%{}%'", search_query.replace('\'', "''")),
            Some("genre") => format!(" AND g.name ILIKE '%{}%'", search_query.replace('\'', "''")),
            Some("price") => format!(" AND CAST(b.price AS TEXT) ILIKE '%{}%'", search_query.replace('\'', "''")),
            _ => format!(" AND (b.name ILIKE '%{}%' OR CONCAT(a.name, ' ', a.second_name, ' ', COALESCE(a.middle_name, '')) ILIKE '%{}%' OR CAST(b.year AS TEXT) ILIKE '%{}%' OR p.name ILIKE '%{}%' OR g.name ILIKE '%{}%')", 
                        search_query.replace('\'', "''"),
                        search_query.replace('\'', "''"),
                        search_query.replace('\'', "''"),
                        search_query.replace('\'', "''"),
                        search_query.replace('\'', "''")),
        };
        query.push_str(&text_condition);
    }
    
    // Фильтр по жанру (если не используется текстовый поиск по жанру)
    if let Some(genre_name) = genre {
        if !genre_name.is_empty() && search_by.as_deref() != Some("genre") {
            query.push_str(&format!(" AND g.name ILIKE '%{}%'", genre_name.replace('\'', "''")));
        }
    }
    
    // Фильтр по минимальной цене
    if let Some(min) = min_price {
        query.push_str(&format!(" AND b.price >= {}", min));
    }
    
    // Фильтр по максимальной цене
    if let Some(max) = max_price {
        query.push_str(&format!(" AND b.price <= {}", max));
    }
    
    // GROUP BY и ORDER BY
    query.push_str(
        r#"
        GROUP BY b.id_book, b.name, b.year, b.price, p.name
        ORDER BY b.name
        "#
    );
    
    println!("SQL Query: {}", query); // Для отладки
    
    sqlx::query_as::<_, BookFullInfo>(&query)
        .fetch_all(&state.db)
        .await
        .map_err(|e| format!("Ошибка поиска: {}", e))
}









//*все жанры */
#[tauri::command]
pub async fn get_all_genres(state: tauri::State<'_, AppState>) -> Result<Vec<String>, String> {
    let query = r#"
        SELECT name 
        FROM genre 
        ORDER BY name
    "#;
    
    let genres: Vec<String> = sqlx::query_scalar(query)
        .fetch_all(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения жанров: {}", e))?;
    
    Ok(genres)
}







//* Получение списка книг на складе */
#[tauri::command]
pub async fn get_inventory(state: tauri::State<'_, AppState>) -> Result<Vec<StockWithBookInfo>, String> {
    let query = r#"
        SELECT 
            s.id_stock,
            s.id_book,
            s.quantity,
            b.name as book_name,
            b.price,
            COALESCE(string_agg(DISTINCT a.name || ' ' || a.second_name, ', '), 'Нет авторов') as authors
        FROM stock s
        JOIN book b ON s.id_book = b.id_book
        LEFT JOIN author_book ab ON b.id_book = ab.book_id
        LEFT JOIN author a ON ab.author_id = a.id_author
        GROUP BY s.id_stock, s.id_book, s.quantity, b.name, b.price
        ORDER BY b.name
    "#;
    
    sqlx::query_as::<_, StockWithBookInfo>(query)
        .fetch_all(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения остатков: {}", e))
}







//*Получение списка поставок */
#[tauri::command]
pub async fn get_supplies(state: tauri::State<'_, AppState>) -> Result<Vec<SupplyWithInfo>, String> {
    let query = r#"
        SELECT 
            s.id_supply,
            s.date,
            s.id_supplier,
            sup.name as supplier_name,
            s.id_employee,
            e.name as employee_name,
            COUNT(si.id_supply_item) as items_count,
            SUM(si.quantity * si.purchase_price) as total_sum
        FROM supply s
        JOIN supplier sup ON s.id_supplier = sup.id_supplier
        JOIN employee e ON s.id_employee = e.id_employee
        LEFT JOIN supply_item si ON s.id_supply = si.id_supply
        GROUP BY s.id_supply, s.date, s.id_supplier, sup.name, s.id_employee, e.name
        ORDER BY s.date DESC
    "#;
    
    sqlx::query_as::<_, SupplyWithInfo>(query)
        .fetch_all(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения поставок: {}", e))
}







//*Получение деталей поставки */
#[tauri::command]
pub async fn get_supply_items(state: tauri::State<'_, AppState>, supply_id: i64) -> Result<Vec<SupplyItemWithInfo>, String> {
    let query = r#"
        SELECT 
            si.id_supply_item,
            si.id_supply,
            si.id_book,
            b.name as book_name,
            si.quantity,
            si.purchase_price,
            si.quantity * si.purchase_price as total
        FROM supply_item si
        JOIN book b ON si.id_book = b.id_book
        WHERE si.id_supply = $1
        ORDER BY b.name
    "#;
    
    sqlx::query_as::<_, SupplyItemWithInfo>(query)
        .bind(supply_id)
        .fetch_all(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения деталей поставки: {}", e))
}









//*Получение продаж (чеков) */
#[tauri::command]
pub async fn get_sales(state: tauri::State<'_, AppState>) -> Result<Vec<ReceiptWithInfo>, String> {
    let query = r#"
        SELECT 
            r.id_receipt,
            r.date,
            r.id_employee,
            e.name as employee_name,
            r.id_customer,
            c.full_name as customer_name,
            r.total_sum,
            r.payment_type,
            COUNT(ri.id_receipt_item) as items_count
        FROM receipt r
        JOIN employee e ON r.id_employee = e.id_employee
        LEFT JOIN customer c ON r.id_customer = c.id_customer
        LEFT JOIN receipt_item ri ON r.id_receipt = ri.id_receipt
        GROUP BY r.id_receipt, r.date, r.id_employee, e.name, r.id_customer, c.full_name, r.total_sum, r.payment_type
        ORDER BY r.date DESC
    "#;
    
    sqlx::query_as::<_, ReceiptWithInfo>(query)
        .fetch_all(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения продаж: {}", e))
}








//*Получение деталей продажи */
#[tauri::command]
pub async fn get_sale_items(state: tauri::State<'_, AppState>, receipt_id: i64) -> Result<Vec<ReceiptItemWithInfo>, String> {
    let query = r#"
        SELECT 
            ri.id_receipt_item,
            ri.id_receipt,
            ri.id_book,
            b.name as book_name,
            ri.quantity,
            ri.price_at_moment,
            ri.quantity * ri.price_at_moment as total
        FROM receipt_item ri
        JOIN book b ON ri.id_book = b.id_book
        WHERE ri.id_receipt = $1
        ORDER BY b.name
    "#;
    
    sqlx::query_as::<_, ReceiptItemWithInfo>(query)
        .bind(receipt_id)
        .fetch_all(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения деталей продажи: {}", e))
}








//*Получение списка покупателей */
#[tauri::command]
pub async fn get_customers(state: tauri::State<'_, AppState>) -> Result<Vec<CustomerWithStats>, String> {
    let query = r#"
        SELECT 
            c.id_customer,
            c.full_name,
            c.phone,
            COUNT(DISTINCT r.id_receipt) as orders_count,
            COALESCE(SUM(r.total_sum), 0) as total_spent
        FROM customer c
        LEFT JOIN receipt r ON c.id_customer = r.id_customer
        GROUP BY c.id_customer, c.full_name, c.phone
        ORDER BY total_spent DESC
    "#;
    
    sqlx::query_as::<_, CustomerWithStats>(query)
        .fetch_all(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения покупателей: {}", e))
}








//*Получение списка сотрудников */
#[tauri::command]
pub async fn get_employees(state: tauri::State<'_, AppState>) -> Result<Vec<EmployeeWithRole>, String> {
    let query = r#"
        SELECT 
            e.id_employee,
            e.name,
            e.id_role,
            r.name as role_name
        FROM employee e
        JOIN role r ON e.id_role = r.id_role
        ORDER BY e.name
    "#;
    
    sqlx::query_as::<_, EmployeeWithRole>(query)
        .fetch_all(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения сотрудников: {}", e))
}







//*Получение статистики для дашборда */
#[tauri::command]
pub async fn get_dashboard_stats(state: tauri::State<'_, AppState>) -> Result<DashboardStats, String> {
    let total_books: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM book")
        .fetch_one(&state.db)
        .await
        .map_err(|e| format!("Ошибка: {}", e))?;
    
    let total_sales: (Option<rust_decimal::Decimal>,) = sqlx::query_as("SELECT SUM(total_sum) FROM receipt WHERE date >= CURRENT_DATE - INTERVAL '30 days'")
        .fetch_one(&state.db)
        .await
        .map_err(|e| format!("Ошибка: {}", e))?;
    
    let total_customers: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM customer")
        .fetch_one(&state.db)
        .await
        .map_err(|e| format!("Ошибка: {}", e))?;
    
    let low_stock: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM stock WHERE quantity < 10")
        .fetch_one(&state.db)
        .await
        .map_err(|e| format!("Ошибка: {}", e))?;
    
    Ok(DashboardStats {
        total_books: total_books.0,
        total_sales: total_sales.0.unwrap_or(rust_decimal::Decimal::new(0, 0)),
        total_customers: total_customers.0,
        low_stock: low_stock.0,
    })
}







//*Добавление в корзину */
#[tauri::command]
pub async fn add_to_cart(book_id: i64, _quantity: i64) -> Result<String, String> {
    // Эта команда просто возвращает успех, логика на фронтенде
    Ok(format!("Книга {} добавлена в корзину", book_id))
}






//* Оформление заказа */
#[tauri::command]
pub async fn checkout(
    state: tauri::State<'_, AppState>,
    customer_id: i64,
    employee_id: i64,
    items: Vec<CartItem>,
    payment_type: String,
) -> Result<Receipt, String> {
    let mut tx = state.db.begin().await.map_err(|e| format!("Ошибка: {}", e))?;
    
    let total_sum: rust_decimal::Decimal = items.iter()
        .map(|item| item.price * rust_decimal::Decimal::from(item.quantity))
        .sum();
    
    let receipt = sqlx::query_as::<_, Receipt>(
        r#"
        INSERT INTO receipt (date, id_employee, id_customer, total_sum, payment_type)
        VALUES (CURRENT_DATE, $1, $2, $3, $4)
        RETURNING *
        "#
    )
    .bind(employee_id)
    .bind(customer_id)
    .bind(total_sum)
    .bind(payment_type)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| format!("Ошибка создания чека: {}", e))?;
    
    for item in items {
        sqlx::query(
            r#"
            INSERT INTO receipt_item (id_receipt, id_book, quantity, price_at_moment)
            VALUES ($1, $2, $3, $4)
            "#
        )
        .bind(receipt.id_receipt)
        .bind(item.book_id)
        .bind(item.quantity)
        .bind(item.price)
        .execute(&mut *tx)
        .await
        .map_err(|e| format!("Ошибка добавления товара: {}", e))?;
        
        // Обновляем склад
        sqlx::query(
            r#"
            UPDATE stock 
            SET quantity = quantity - $1 
            WHERE id_book = $2
            "#
        )
        .bind(item.quantity)
        .bind(item.book_id)
        .execute(&mut *tx)
        .await
        .map_err(|e| format!("Ошибка обновления склада: {}", e))?;
    }
    
    tx.commit().await.map_err(|e| format!("Ошибка подтверждения: {}", e))?;
    
    Ok(receipt)
}







//* Получение заказов пользователя */
#[tauri::command]
pub async fn get_user_orders(state: tauri::State<'_, AppState>, customer_id: i64) -> Result<Vec<ReceiptWithInfo>, String> {
    let query = r#"
        SELECT 
            r.id_receipt,
            r.date,
            r.id_employee,
            e.name as employee_name,
            r.id_customer,
            c.full_name as customer_name,
            r.total_sum,
            r.payment_type,
            COUNT(ri.id_receipt_item) as items_count
        FROM receipt r
        JOIN employee e ON r.id_employee = e.id_employee
        JOIN customer c ON r.id_customer = c.id_customer
        LEFT JOIN receipt_item ri ON r.id_receipt = ri.id_receipt
        WHERE r.id_customer = $1
        GROUP BY r.id_receipt, r.date, r.id_employee, e.name, r.id_customer, c.full_name, r.total_sum, r.payment_type
        ORDER BY r.date DESC
    "#;
    
    sqlx::query_as::<_, ReceiptWithInfo>(query)
        .bind(customer_id)
        .fetch_all(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения заказов: {}", e))
}








//*Получение списка ролей */
#[tauri::command]
pub async fn get_roles(state: tauri::State<'_, AppState>) -> Result<Vec<RoleInfo>, String> {
    let query = r#"
        SELECT id_role, name 
        FROM role 
        ORDER BY id_role
    "#;
    
    sqlx::query_as::<_, RoleInfo>(query)
        .fetch_all(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения ролей: {}", e))
}








//*Добавление нового сотрудника */
#[tauri::command]
pub async fn add_employee(
    state: tauri::State<'_, AppState>,
    name: String,
    id_role: i64,
) -> Result<Employee, String> {
    let employee = sqlx::query_as::<_, Employee>(
        r#"
        INSERT INTO employee (name, id_role)
        VALUES ($1, $2)
        RETURNING *
        "#
    )
    .bind(&name)
    .bind(id_role)
    .fetch_one(&state.db)
    .await
    .map_err(|e| format!("Ошибка добавления сотрудника: {}", e))?;
    
    Ok(employee)
}








//*Обновление информации о сотруднике */
#[tauri::command]
pub async fn update_employee(
    state: tauri::State<'_, AppState>,
    id_employee: i64,
    name: String,
    id_role: i64,
) -> Result<Employee, String> {
    let employee = sqlx::query_as::<_, Employee>(
        r#"
        UPDATE employee 
        SET name = $1, id_role = $2
        WHERE id_employee = $3
        RETURNING *
        "#
    )
    .bind(&name)
    .bind(id_role)
    .bind(id_employee)
    .fetch_one(&state.db)
    .await
    .map_err(|e| format!("Ошибка обновления сотрудника: {}", e))?;
    
    Ok(employee)
}








//*Удаление сотрудника */
#[tauri::command]
pub async fn delete_employee(
    state: tauri::State<'_, AppState>,
    id_employee: i64,
) -> Result<String, String> {
    sqlx::query("DELETE FROM employee WHERE id_employee = $1")
        .bind(id_employee)
        .execute(&state.db)
        .await
        .map_err(|e| format!("Ошибка удаления сотрудника: {}", e))?;
    
    Ok("Сотрудник успешно удален".to_string())
}






//*Получение сотрудника по ID */
#[tauri::command]
pub async fn get_employee_by_id(
    state: tauri::State<'_, AppState>,
    id_employee: i64,
) -> Result<EmployeeWithRole, String> {
    let query = r#"
        SELECT 
            e.id_employee,
            e.name,
            e.id_role,
            r.name as role_name
        FROM employee e
        JOIN role r ON e.id_role = r.id_role
        WHERE e.id_employee = $1
    "#;
    
    sqlx::query_as::<_, EmployeeWithRole>(query)
        .bind(id_employee)
        .fetch_one(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения сотрудника: {}", e))
}







//*Получение полной информации о пользователе *///*Получение полной информации о пользователе */
#[tauri::command]
pub async fn get_user_profile(
    state: tauri::State<'_, AppState>,
    user_id: i64,
) -> Result<UserProfileInfo, String> {
    let query = r#"
        SELECT 
            u.id_app_user,
            u.username,
            u.email,
            u.id_role,
            COALESCE(r.name, 'Неизвестно') as role_name,
            u.id_customer,
            c.full_name as customer_name,
            c.phone as customer_phone,
            u.id_employee,
            e.name as employee_name
        FROM app_user u
        LEFT JOIN role r ON u.id_role = r.id_role
        LEFT JOIN customer c ON u.id_customer = c.id_customer
        LEFT JOIN employee e ON u.id_employee = e.id_employee
        WHERE u.id_app_user = $1
    "#;
    
    let raw: UserProfileRaw = sqlx::query_as::<_, UserProfileRaw>(query)
        .bind(user_id)
        .fetch_one(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения профиля: {}", e))?;
    
    // Для администраторов и продавцов берем данные из employee
    let (full_name, phone) = if raw.id_role == 1 || raw.id_role == 2 {
        (raw.employee_name.clone(), None)  // Добавлен .clone()
    } else {
        (raw.customer_name.clone(), raw.customer_phone.clone())  // Добавлены .clone()
    };
    
    Ok(UserProfileInfo {
        id_app_user: raw.id_app_user,
        username: raw.username,
        email: raw.email,
        id_role: raw.id_role,
        role_name: raw.role_name,
        id_customer: raw.id_customer,
        full_name,
        phone,
        id_employee: raw.id_employee,
        employee_name: raw.employee_name,
    })
}





//*Обновление профиля пользователя */
#[tauri::command]
pub async fn update_user_profile(
    state: tauri::State<'_, AppState>,
    user_id: i64,
    full_name: String,
    phone: Option<String>,
    email: String,
) -> Result<String, String> {
    let mut tx = state.db.begin().await
        .map_err(|e| format!("Ошибка начала транзакции: {}", e))?;
    
    // Получаем информацию о пользователе
    let user_info: Option<(i64, Option<i64>, Option<i64>)> = sqlx::query_as(
        "SELECT id_role, id_customer, id_employee FROM app_user WHERE id_app_user = $1"
    )
    .bind(user_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| format!("Ошибка получения информации о пользователе: {}", e))?;
    
    let (role_id, customer_id, employee_id) = match user_info {
        Some((r, c, e)) => (r, c, e),
        None => return Err("Пользователь не найден".to_string()),
    };
    
    // Для администраторов (role_id = 1) и продавцов (role_id = 2) обновляем employee
    if role_id == 1 || role_id == 2 {
        if let Some(emp_id) = employee_id {
            // Обновляем существующего сотрудника
            sqlx::query(
                r#"
                UPDATE employee 
                SET name = $1
                WHERE id_employee = $2
                "#
            )
            .bind(&full_name)
            .bind(emp_id)
            .execute(&mut *tx)
            .await
            .map_err(|e| format!("Ошибка обновления профиля сотрудника: {}", e))?;
        } else {
            // Создаем нового сотрудника, если его нет
            let new_employee_id: (i64,) = sqlx::query_as(
                r#"
                INSERT INTO employee (name, id_role)
                VALUES ($1, $2)
                RETURNING id_employee
                "#
            )
            .bind(&full_name)
            .bind(role_id)
            .fetch_one(&mut *tx)
            .await
            .map_err(|e| format!("Ошибка создания профиля сотрудника: {}", e))?;
            
            // Обновляем ссылку в app_user
            sqlx::query(
                r#"
                UPDATE app_user
                SET id_employee = $1
                WHERE id_app_user = $2
                "#
            )
            .bind(new_employee_id.0)
            .bind(user_id)
            .execute(&mut *tx)
            .await
            .map_err(|e| format!("Ошибка связывания с сотрудником: {}", e))?;
        }
    } else {
        // Для покупателей (role_id = 3) обновляем customer
        if let Some(cust_id) = customer_id {
            // Обновляем существующего покупателя
            sqlx::query(
                r#"
                UPDATE customer 
                SET full_name = $1, phone = $2
                WHERE id_customer = $3
                "#
            )
            .bind(&full_name)
            .bind(&phone)
            .bind(cust_id)
            .execute(&mut *tx)
            .await
            .map_err(|e| format!("Ошибка обновления профиля покупателя: {}", e))?;
        } else {
            // Создаем нового покупателя, если его нет
            let new_customer_id: (i64,) = sqlx::query_as(
                r#"
                INSERT INTO customer (full_name, phone)
                VALUES ($1, $2)
                RETURNING id_customer
                "#
            )
            .bind(&full_name)
            .bind(&phone)
            .fetch_one(&mut *tx)
            .await
            .map_err(|e| format!("Ошибка создания профиля покупателя: {}", e))?;
            
            // Обновляем ссылку в app_user
            sqlx::query(
                r#"
                UPDATE app_user
                SET id_customer = $1
                WHERE id_app_user = $2
                "#
            )
            .bind(new_customer_id.0)
            .bind(user_id)
            .execute(&mut *tx)
            .await
            .map_err(|e| format!("Ошибка связывания с покупателем: {}", e))?;
        }
    }
    
    // Обновляем email в app_user
    sqlx::query(
        r#"
        UPDATE app_user 
        SET email = $1
        WHERE id_app_user = $2
        "#
    )
    .bind(&email)
    .bind(user_id)
    .execute(&mut *tx)
    .await
    .map_err(|e| format!("Ошибка обновления email: {}", e))?;
    
    tx.commit().await
        .map_err(|e| format!("Ошибка сохранения: {}", e))?;
    
    Ok("Профиль успешно обновлен".to_string())
}







// Добавьте в конец commands.rs

// Получение корзины пользователя
#[tauri::command]
pub async fn get_cart(
    state: tauri::State<'_, AppState>,
    customer_id: i32,  // Изменено с i64 на i32
) -> Result<Vec<CartItemWithInfo>, String> {
    let query = r#"
        SELECT 
            c.id_cart,
            c.id_book,
            c.quantity,
            b.name as book_name,
            b.price,
            COALESCE(string_agg(DISTINCT a.name || ' ' || a.second_name, ', '), 'Нет авторов') as authors
        FROM cart c
        JOIN book b ON c.id_book = b.id_book
        LEFT JOIN author_book ab ON b.id_book = ab.book_id
        LEFT JOIN author a ON ab.author_id = a.id_author
        WHERE c.id_customer = $1
        GROUP BY c.id_cart, c.id_book, c.quantity, b.name, b.price
        ORDER BY c.id_cart
    "#;
    
    sqlx::query_as::<_, CartItemWithInfo>(query)
        .bind(customer_id)
        .fetch_all(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения корзины: {}", e))
}

// Добавление товара в корзину
#[tauri::command]
pub async fn add_to_cart_db(
    state: tauri::State<'_, AppState>,
    customer_id: i32,  // Изменено с i64 на i32
    book_id: i32,      // Изменено с i64 на i32
    quantity: i32,     // Изменено с i64 на i32
) -> Result<String, String> {
    // Проверяем, есть ли уже такой товар в корзине
    let existing: Option<(i32,)> = sqlx::query_as(
        "SELECT id_cart FROM cart WHERE id_customer = $1 AND id_book = $2"
    )
    .bind(customer_id)
    .bind(book_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| format!("Ошибка проверки корзины: {}", e))?;
    
    if let Some((cart_id,)) = existing {
        // Обновляем количество
        sqlx::query(
            "UPDATE cart SET quantity = quantity + $1 WHERE id_cart = $2"
        )
        .bind(quantity)
        .bind(cart_id)
        .execute(&state.db)
        .await
        .map_err(|e| format!("Ошибка обновления корзины: {}", e))?;
    } else {
        // Добавляем новый товар
        sqlx::query(
            "INSERT INTO cart (id_customer, id_book, quantity) VALUES ($1, $2, $3)"
        )
        .bind(customer_id)
        .bind(book_id)
        .bind(quantity)
        .execute(&state.db)
        .await
        .map_err(|e| format!("Ошибка добавления в корзину: {}", e))?;
    }
    
    Ok("Товар добавлен в корзину".to_string())
}

// Обновление количества товара в корзине
#[tauri::command]
pub async fn update_cart_item(
    state: tauri::State<'_, AppState>,
    cart_id: i32,      // Изменено с i64 на i32
    quantity: i32,     // Изменено с i64 на i32
) -> Result<String, String> {
    sqlx::query(
        "UPDATE cart SET quantity = $1 WHERE id_cart = $2"
    )
    .bind(quantity)
    .bind(cart_id)
    .execute(&state.db)
    .await
    .map_err(|e| format!("Ошибка обновления корзины: {}", e))?;
    
    Ok("Корзина обновлена".to_string())
}






//*Удаление товара из корзины */
#[tauri::command]
pub async fn remove_from_cart(
    state: tauri::State<'_, AppState>,
    cart_id: i32,      // Изменено с i64 на i32
) -> Result<String, String> {
    sqlx::query("DELETE FROM cart WHERE id_cart = $1")
        .bind(cart_id)
        .execute(&state.db)
        .await
        .map_err(|e| format!("Ошибка удаления из корзины: {}", e))?;
    
    Ok("Товар удален из корзины".to_string())
}




//*Очистка корзины */
#[tauri::command]
pub async fn clear_cart(
    state: tauri::State<'_, AppState>,
    customer_id: i32,  // Изменено с i64 на i32
) -> Result<String, String> {
    sqlx::query("DELETE FROM cart WHERE id_customer = $1")
        .bind(customer_id)
        .execute(&state.db)
        .await
        .map_err(|e| format!("Ошибка очистки корзины: {}", e))?;
    
    Ok("Корзина очищена".to_string())
}






// Добавьте в конец commands.rs

// Получение списка книг для продажи
#[tauri::command]
pub async fn get_books_for_sale(
    state: tauri::State<'_, AppState>,
) -> Result<Vec<BookForSale>, String> {
    println!("=== get_books_for_sale вызвана ===");
    
    let query = r#"
        SELECT 
            b.id_book::INTEGER as id_book,
            b.name,
            b.price,
            COALESCE(
                string_agg(DISTINCT a.name || ' ' || a.second_name, ', '), 
                'Автор не указан'
            ) as authors,
            COALESCE(s.quantity, 0) as stock_quantity
        FROM book b
        INNER JOIN stock s ON b.id_book = s.id_book
        LEFT JOIN author_book ab ON b.id_book = ab.book_id
        LEFT JOIN author a ON ab.author_id = a.id_author
        WHERE s.quantity > 0
        GROUP BY b.id_book, b.name, b.price, s.quantity
        ORDER BY b.name
    "#;
    
    match sqlx::query_as::<_, BookForSale>(query)
        .fetch_all(&state.db)
        .await
    {
        Ok(books) => {
            println!("Успешно загружено {} книг", books.len());
            for book in &books {
                println!("  - ID: {}, Название: {}, Остаток: {}", 
                         book.id_book, book.name, book.stock_quantity);
            }
            Ok(books)
        },
        Err(e) => {
            println!("ОШИБКА при загрузке книг: {}", e);
            Err(format!("Ошибка получения книг для продажи: {}", e))
        }
    }
}

// Создание новой продажи
#[tauri::command]
pub async fn create_sale(
    state: tauri::State<'_, AppState>,
    employee_id: i64,
    customer_name: String,
    customer_phone: Option<String>,
    items: Vec<SaleItemInput>,
    payment_type: String,
) -> Result<ReceiptWithDetails, String> {
    let mut tx = state.db.begin().await
        .map_err(|e| format!("Ошибка начала транзакции: {}", e))?;
    
    // Находим или создаем покупателя
   let customer_id: i64 = if customer_name.is_empty() {
    // Гость
    let existing_guest: Option<i64> = sqlx::query_scalar(
        "SELECT id_customer FROM customer WHERE full_name = 'Гость' LIMIT 1"
    )
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| format!("Ошибка поиска гостя: {}", e))?;
    
    match existing_guest {
        Some(id) => id,
        None => {
            sqlx::query_scalar(
                "INSERT INTO customer (full_name, phone) VALUES ('Гость', NULL) RETURNING id_customer"
            )
            .fetch_one(&mut *tx)
            .await
            .map_err(|e| format!("Ошибка создания гостя: {}", e))?
        }
    }
} else {
    // Ищем существующего покупателя
    let existing: Option<i64> = sqlx::query_scalar(
        "SELECT id_customer FROM customer WHERE full_name = $1 AND ($2::TEXT IS NULL OR phone = $2)"
    )
    .bind(&customer_name)
    .bind(&customer_phone)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| format!("Ошибка поиска покупателя: {}", e))?;
    
    match existing {
        Some(id) => id,
        None => {
            // Создаем нового покупателя
            sqlx::query_scalar(
                "INSERT INTO customer (full_name, phone) VALUES ($1, $2) RETURNING id_customer"
            )
            .bind(&customer_name)
            .bind(&customer_phone)
            .fetch_one(&mut *tx)
            .await
            .map_err(|e| format!("Ошибка создания покупателя: {}", e))?
        }
    }
};
    
    // Вычисляем общую сумму
    let total_sum: rust_decimal::Decimal = items.iter()
        .map(|item| item.price * rust_decimal::Decimal::from(item.quantity))
        .sum();
    
    // Создаем чек
    let receipt = sqlx::query_as::<_, Receipt>(
        r#"
        INSERT INTO receipt (date, id_employee, id_customer, total_sum, payment_type)
        VALUES (CURRENT_DATE, $1, $2, $3, $4)
        RETURNING *
        "#
    )
    .bind(employee_id)
    .bind(customer_id)
    .bind(total_sum)
    .bind(payment_type)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| format!("Ошибка создания чека: {}", e))?;
    
    // Добавляем товары в чек и обновляем склад
    for item in items {
        sqlx::query(
            r#"
            INSERT INTO receipt_item (id_receipt, id_book, quantity, price_at_moment)
            VALUES ($1, $2, $3, $4)
            "#
        )
        .bind(receipt.id_receipt)
        .bind(item.book_id)
        .bind(item.quantity)
        .bind(item.price)
        .execute(&mut *tx)
        .await
        .map_err(|e| format!("Ошибка добавления товара: {}", e))?;
        
        // Обновляем склад
        sqlx::query(
            r#"
            UPDATE stock 
            SET quantity = quantity - $1 
            WHERE id_book = $2
            "#
        )
        .bind(item.quantity)
        .bind(item.book_id)
        .execute(&mut *tx)
        .await
        .map_err(|e| format!("Ошибка обновления склада: {}", e))?;
    }
    
    tx.commit().await
        .map_err(|e| format!("Ошибка подтверждения: {}", e))?;
    
    // Получаем детали чека
    let receipt_details = get_receipt_details(&state.db, receipt.id_receipt).await?;
    
    Ok(receipt_details)
}

// Получение деталей чека
async fn get_receipt_details(
    db: &PgPool,
    receipt_id: i64,
) -> Result<ReceiptWithDetails, String> {
    let receipt_info: ReceiptInfo = sqlx::query_as(
        r#"
        SELECT 
            r.id_receipt,
            r.date,
            r.total_sum,
            r.payment_type,
            e.name as employee_name,
            c.full_name as customer_name,
            c.phone as customer_phone
        FROM receipt r
        JOIN employee e ON r.id_employee = e.id_employee
        JOIN customer c ON r.id_customer = c.id_customer
        WHERE r.id_receipt = $1
        "#
    )
    .bind(receipt_id)
    .fetch_one(db)
    .await
    .map_err(|e| format!("Ошибка получения информации о чеке: {}", e))?;
    
    let items: Vec<ReceiptItemDetail> = sqlx::query_as(
        r#"
        SELECT 
            ri.id_receipt_item,
            b.name as book_name,
            ri.quantity,
            ri.price_at_moment,
            ri.quantity * ri.price_at_moment as total
        FROM receipt_item ri
        JOIN book b ON ri.id_book = b.id_book
        WHERE ri.id_receipt = $1
        "#
    )
    .bind(receipt_id)
    .fetch_all(db)
    .await
    .map_err(|e| format!("Ошибка получения товаров чека: {}", e))?;
    
    Ok(ReceiptWithDetails {
        receipt: receipt_info,
        items,
    })
}

// Получение списка поставщиков
#[tauri::command]
pub async fn get_suppliers(state: tauri::State<'_, AppState>) -> Result<Vec<SupplierInfo>, String> {
    let query = r#"
        SELECT id_supplier, name, phone
        FROM supplier
        ORDER BY name
    "#;
    
    sqlx::query_as::<_, SupplierInfo>(query)
        .fetch_all(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения поставщиков: {}", e))
}

// Создание новой поставки
#[tauri::command]
pub async fn create_supply(
    state: tauri::State<'_, AppState>,
    employee_id: i64,
    supplier_id: i64,
    items: Vec<SupplyItemInput>,
) -> Result<SupplyWithDetails, String> {
    let mut tx = state.db.begin().await
        .map_err(|e| format!("Ошибка начала транзакции: {}", e))?;
    
    // Создаем поставку
    let supply = sqlx::query_as::<_, Supply>(
        r#"
        INSERT INTO supply (date, id_supplier, id_employee)
        VALUES (CURRENT_DATE, $1, $2)
        RETURNING *
        "#
    )
    .bind(supplier_id)
    .bind(employee_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| format!("Ошибка создания поставки: {}", e))?;
    
    // Добавляем товары в поставку и обновляем склад
    for item in &items {
        sqlx::query(
            r#"
            INSERT INTO supply_item (id_supply, id_book, quantity, purchase_price)
            VALUES ($1, $2, $3, $4)
            "#
        )
        .bind(supply.id_supply)
        .bind(item.book_id)
        .bind(item.quantity)
        .bind(item.purchase_price)
        .execute(&mut *tx)
        .await
        .map_err(|e| format!("Ошибка добавления товара в поставку: {}", e))?;
        
        // Обновляем склад (увеличиваем количество)
        let existing: Option<(i64,)> = sqlx::query_as(
            "SELECT id_stock FROM stock WHERE id_book = $1"
        )
        .bind(item.book_id)
        .fetch_optional(&mut *tx)
        .await
        .map_err(|e| format!("Ошибка проверки склада: {}", e))?;
        
        if let Some((_stock_id,)) = existing {
            // Обновляем существующий склад
            sqlx::query(
                "UPDATE stock SET quantity = quantity + $1 WHERE id_book = $2"
            )
            .bind(item.quantity)
            .bind(item.book_id)
            .execute(&mut *tx)
            .await
            .map_err(|e| format!("Ошибка обновления склада: {}", e))?;
        } else {
            // Создаем новую запись на складе
            sqlx::query(
                "INSERT INTO stock (id_book, quantity) VALUES ($1, $2)"
            )
            .bind(item.book_id)
            .bind(item.quantity)
            .execute(&mut *tx)
            .await
            .map_err(|e| format!("Ошибка создания записи на складе: {}", e))?;
        }
    }
    
    tx.commit().await
        .map_err(|e| format!("Ошибка подтверждения: {}", e))?;
    
    Ok(SupplyWithDetails {
    id_supply: supply.id_supply,
    date: supply.date,
    supplier_id,
    employee_id,
    items_count: items.len() as i64,
    })
}







// Добавьте в конец commands.rs

// Создание нового пользователя с логином и паролем (администратора или сотрудника)
#[tauri::command]
pub async fn create_employee_user(
    state: tauri::State<'_, AppState>,
    name: String,
    id_role: i64,
    username: String,
    email: String,
    password: String,
) -> Result<String, String> {
    // Проверяем, существует ли пользователь
    let exists: Option<(i64,)> = sqlx::query_as(
        "SELECT id_app_user FROM app_user WHERE username = $1 OR email = $2"
    )
    .bind(&username)
    .bind(&email)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| format!("Ошибка проверки пользователя: {}", e))?;

    if exists.is_some() {
        return Err("Пользователь с таким логином или email уже существует".to_string());
    }

    let mut tx = state.db.begin().await
        .map_err(|e| format!("Ошибка начала транзакции: {}", e))?;

    // Создаем запись в employee
    let employee_id: (i64,) = sqlx::query_as(
        "INSERT INTO employee (name, id_role) VALUES ($1, $2) RETURNING id_employee"
    )
    .bind(&name)
    .bind(id_role)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| format!("Ошибка создания профиля сотрудника: {}", e))?;

    // Создаем пользователя
    let result = sqlx::query(
        r#"
        INSERT INTO app_user 
        (username, email, password_hash, id_role, id_customer, id_employee, is_active, created_at)
        VALUES ($1, $2, $3, $4, NULL, $5, true, $6)
        "#
    )
    .bind(&username.trim())
    .bind(&email.trim().to_lowercase())
    .bind(&password)
    .bind(id_role)
    .bind(employee_id.0)
    .bind(chrono::Utc::now())
    .execute(&mut *tx)
    .await
    .map_err(|e| format!("Ошибка создания пользователя: {}", e))?;

    tx.commit().await
        .map_err(|e| format!("Ошибка коммита транзакции: {}", e))?;

    if result.rows_affected() == 1 {
        Ok(format!("Сотрудник '{}' успешно создан! Логин: {}, Пароль: {}", name, username, password))
    } else {
        Err("Не удалось создать сотрудника".to_string())
    }
}

// Обновление данных сотрудника вместе с учетной записью
#[tauri::command]
pub async fn update_employee_user(
    state: tauri::State<'_, AppState>,
    id_employee: i64,
    name: String,
    id_role: i64,
    username: String,
    email: String,
) -> Result<String, String> {
    let mut tx = state.db.begin().await
        .map_err(|e| format!("Ошибка начала транзакции: {}", e))?;

    // Обновляем данные сотрудника
    sqlx::query(
        "UPDATE employee SET name = $1, id_role = $2 WHERE id_employee = $3"
    )
    .bind(&name)
    .bind(id_role)
    .bind(id_employee)
    .execute(&mut *tx)
    .await
    .map_err(|e| format!("Ошибка обновления сотрудника: {}", e))?;

    // Обновляем данные пользователя
    sqlx::query(
        "UPDATE app_user SET username = $1, email = $2 WHERE id_employee = $3"
    )
    .bind(&username)
    .bind(&email)
    .bind(id_employee)
    .execute(&mut *tx)
    .await
    .map_err(|e| format!("Ошибка обновления пользователя: {}", e))?;

    tx.commit().await
        .map_err(|e| format!("Ошибка коммита транзакции: {}", e))?;

    Ok("Данные сотрудника обновлены".to_string())
}

// Получение данных сотрудника с учетной записью
#[tauri::command]
pub async fn get_employee_with_user(
    state: tauri::State<'_, AppState>,
    id_employee: i64,
) -> Result<EmployeeWithUser, String> {
    let query = r#"
        SELECT 
            e.id_employee,
            e.name,
            e.id_role,
            r.name as role_name,
            u.username,
            u.email
        FROM employee e
        JOIN role r ON e.id_role = r.id_role
        JOIN app_user u ON e.id_employee = u.id_employee
        WHERE e.id_employee = $1
    "#;
    
    sqlx::query_as::<_, EmployeeWithUser>(query)
        .bind(id_employee)
        .fetch_one(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения данных сотрудника: {}", e))
}



// Получение продаж по сотрудникам
#[tauri::command]
pub async fn get_sales_by_employee(state: tauri::State<'_, AppState>) -> Result<Vec<SalesByEmployee>, String> {
    let query = r#"
        SELECT 
            e.name as employee_name,
            COUNT(r.id_receipt) as receipts_count,
            COALESCE(SUM(r.total_sum), 0) as total_sales,
            COALESCE(AVG(r.total_sum), 0) as avg_check
        FROM employee e
        LEFT JOIN receipt r ON e.id_employee = r.id_employee
        GROUP BY e.id_employee, e.name
        ORDER BY total_sales DESC
    "#;
    
    #[derive(Debug, sqlx::FromRow, serde::Serialize)]
    struct SalesStatsRaw {
        employee_name: String,
        receipts_count: i64,
        total_sales: rust_decimal::Decimal,
        avg_check: rust_decimal::Decimal,
    }
    
    let stats = sqlx::query_as::<_, SalesStatsRaw>(query)
        .fetch_all(&state.db)
        .await
        .map_err(|e| format!("Ошибка получения статистики: {}", e))?;
    
    Ok(stats.into_iter().map(|s| SalesByEmployee {
        employee_name: s.employee_name,
        receipts_count: s.receipts_count,
        total_sales: s.total_sales,
        avg_check: s.avg_check,
    }).collect())
}