use crate::{AppState, AuthResponse, AppUser,BookFullInfo};
use sqlx::{query, query_as};  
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