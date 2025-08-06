import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_bcrypt import Bcrypt  # Import Bcrypt
import logging
import os
import mysql.connector  # Import the MySQL connector
from mysql.connector import Error
import jwt  # Import the JWT library
import datetime  # To set token expiration
from functools import wraps
import json  # <-- Import the json library
from dotenv import load_dotenv  # <-- Import for .env file
import google.generativeai as genai  # <-- Import Gemini library
import httpx

load_dotenv()

# --- Basic Setup ---
if not os.path.exists('logs'):
    os.makedirs('logs')

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler("logs/app.log"),
        logging.StreamHandler()
    ]
)

try:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        logging.warning("GEMINI_API_KEY not found in .env file. AI features will be disabled.")
    else:
        # Create a custom HTTP client that does NOT verify SSL certificates (for debugging)
        client = httpx.Client(verify=False)
        
        # Configure the Gemini client to use our custom transport
        genai.configure(
            api_key=api_key,
            transport=httpx.Transport(client=client)
        )
        logging.info("Gemini AI configured successfully (with SSL verification disabled).")
except Exception as e:
    logging.error(f"Failed to configure Gemini AI: {e}")

app = Flask(__name__)
# CORS(app)
CORS(app, resources={r"/api/*": {"origins": "*"}}, supports_credentials=True)
bcrypt = Bcrypt(app)

BASE_DIR = os.path.abspath(os.path.dirname(__file__))

app.config['SECRET_KEY'] = 'asdhjk21wWQRUkdnf134WIokmzknaQEUQRMAP'
app.config['MYSQL_HOST'] = 'localhost'
app.config['MYSQL_USER'] = 'root'
app.config['MYSQL_PASSWORD'] = 'Radio@369'
app.config['MYSQL_DB'] = 'trading_platform'
app.config['MYSQL_CURSORCLASS'] = 'DictCursor'


def get_db_connection():
    try:
        conn = mysql.connector.connect(
            host=app.config['MYSQL_HOST'],
            user=app.config['MYSQL_USER'],
            password=app.config['MYSQL_PASSWORD'],
            database=app.config['MYSQL_DB']
        )
        return conn
    except Error as e:
        logging.error(f"Error connecting to MySQL: {e}")
        return None


def get_path(relative_path):
    """Helper function to create an absolute path from a relative one."""
    return os.path.join(BASE_DIR, relative_path)


STOCKS = {
    'MSFT': {
        'historical': get_path('trade_data/simulation_historical_data/MSFT_2025_historical.csv'),
        'live': get_path('trade_data/simulation_price_data_July_1-Aug_30/simulated_MSFT_live.csv')
    },
    'AAPL': {
        'historical': get_path('trade_data/simulation_historical_data/simulated_AAPL_2025_historical.csv'),
        'live': get_path('trade_data/simulation_price_data_July_1-Aug_30/simulated_AAPL_live.csv')
    },
    'WMT': {
        'historical': get_path('trade_data/simulation_historical_data/WMT_2025_historical.csv'),
        'live': get_path('trade_data/simulation_price_data_July_1-Aug_30/simulated_WMT_live.csv')
    },
    'TSLA': {
        'historical': get_path('trade_data/simulation_historical_data/TSLA_2025_historical.csv'),
        'live': get_path('trade_data/simulation_price_data_July_1-Aug_30/simulated_TSLA_live.csv')
    },
    'UL': {
        'historical': get_path('trade_data/simulation_historical_data/UL_2025_historical.csv'),
        'live': get_path('trade_data/simulation_price_data_July_1-Aug_30/simulated_UL_live.csv')
    },
    'GOOG': {
        'historical': get_path('trade_data/simulation_historical_data/GOOG_2025_historical.csv'),
        'live': get_path('trade_data/simulation_price_data_July_1-Aug_30/simulated_GOOG_live.csv')
    },
    'IBM': {
        'historical': get_path('trade_data/simulation_historical_data/IBM_2025_historical.csv'),
        'live': get_path('trade_data/simulation_price_data_July_1-Aug_30/simulated_IBM_live.csv')
    }
}

# app.py

# --- NEW, "CORS-aware" version of the decorator ---


def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        # The OPTIONS request is a preflight request that doesn't carry the token.
        # We must allow it to pass through for CORS to work with protected routes.
        if request.method == 'OPTIONS':
            # You can either call the function and let it handle the OPTIONS,
            # or more simply, return a 200 OK response here.
            # Let's let the view function handle it, as we already have that logic.
            # But since it won't have a token, we can't get a user_id.
            # The cleanest solution is for the decorator to handle the OPTIONS response directly.

            # This manual response is enough for the browser's preflight check.
            # Flask-CORS will add the necessary `Access-Control-Allow-*` headers.
            return jsonify({'status': 'ok'}), 200

        token = None
        # Check if 'Authorization' header is in the request
        if 'Authorization' in request.headers:
            token = request.headers['Authorization'].split(" ")[1]

        if not token:
            return jsonify({'message': 'Token is missing!'}), 401

        try:
            data = jwt.decode(
                token, app.config['SECRET_KEY'], algorithms=["HS256"])
            current_user_id = data['user_id']
        except jwt.ExpiredSignatureError:
            return jsonify({'message': 'Token has expired!'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'message': 'Token is invalid!'}), 401

        return f(current_user_id, *args, **kwargs)

    return decorated

@app.route('/api/portfolio', methods=['GET', 'OPTIONS'])
@token_required
def get_portfolio(current_user_id):
    # This function's OPTIONS request is now handled by the decorator,
    # so we can remove the manual check from here.

    conn = get_db_connection()
    if conn is None:
        return jsonify({"error": "Database connection failed"}), 500

    cursor = conn.cursor(dictionary=True)
    try:
        # Fetch user's cash balance
        cursor.execute(
            "SELECT cash_balance FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()

        # --- ADD THIS CHECK ---
        if not user:
            logging.error(
                f"Portfolio fetch failed: User with id {current_user_id} not found.")
            # 404 Not Found is appropriate here
            return jsonify({'error': 'User not found'}), 404

        # Fetch user's stock holdings
        cursor.execute(
            "SELECT symbol, quantity, average_purchase_price FROM portfolio_holdings WHERE user_id = %s AND quantity > 0", (current_user_id,))
        holdings = cursor.fetchall()

        portfolio_data = {
            'cash_balance': user['cash_balance'],
            'holdings': holdings
        }
        return jsonify(portfolio_data), 200
    except Error as e:
        logging.error(
            f"Could not fetch portfolio for user {current_user_id}: {e}")
        return jsonify({"error": "An internal error occurred"}), 500
    finally:
        cursor.close()
        conn.close()


@app.route('/api/register', methods=['POST', 'OPTIONS'])
def register_user():
    # MANUALLY HANDLE THE PREFLIGHT REQUEST
    # if request.method == 'OPTIONS':
    #     return jsonify({'status': 'ok'}), 200

    # THE REST OF YOUR ORIGINAL CODE FOR THE 'POST' REQUEST
    data = request.get_json()
    username = data.get('username')
    email = data.get('email')
    password = data.get('password')

    if not username or not email or not password:
        return jsonify({"error": "Missing username, email, or password"}), 400

    password_hash = bcrypt.generate_password_hash(password).decode('utf-8')

    conn = get_db_connection()
    if conn is None:
        return jsonify({"error": "Database connection failed"}), 500

    cursor = conn.cursor()

    try:
        cursor.execute(
            "INSERT INTO users (username, email, password_hash) VALUES (%s, %s, %s)",
            (username, email, password_hash)
        )
        conn.commit()
        logging.info(f"New user registered: {username}")
        return jsonify({"message": f"User {username} registered successfully"}), 201
    except mysql.connector.IntegrityError as e:
        logging.warning(f"Registration failed for {username}: {e}")
        return jsonify({"error": "Username or email already exists"}), 409
    except Error as e:
        logging.error(f"Could not insert user {username}: {e}")
        return jsonify({"error": "An internal error occurred during registration"}), 500
    finally:
        cursor.close()
        conn.close()


@app.route('/api/login', methods=['POST', 'OPTIONS'])
def login_user():
    if request.method == 'OPTIONS':
        return jsonify({'status': 'ok'}), 200
    
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')

    if not email or not password:
        return jsonify({"error": "Missing email or password"}), 400

    conn = get_db_connection()
    if conn is None:
        return jsonify({"error": "Database connection failed"}), 500

    # Using a dictionary cursor to easily access columns by name
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute(
            "SELECT id, username, password_hash FROM users WHERE email = %s", (email,))
        user = cursor.fetchone()

        if not user:
            logging.warning(f"Login failed for email {email}: User not found.")
            # Unauthorized
            return jsonify({"error": "Invalid credentials"}), 401

        # Check if the hashed password matches
        if bcrypt.check_password_hash(user['password_hash'], password):
            # Password is correct, create JWT token
            token = jwt.encode({
                'user_id': user['id'],
                # Token expires in 24 hours
                'exp': datetime.datetime.utcnow() + datetime.timedelta(hours=24)
            }, app.config['SECRET_KEY'], algorithm="HS256")

            logging.info(f"User {user['username']} logged in successfully.")
            return jsonify({
                "message": "Login successful",
                "access_token": token,
                "username": user['username']
            }), 200
        else:
            logging.warning(
                f"Login failed for email {email}: Incorrect password.")
            return jsonify({"error": "Invalid credentials"}), 401

    except Error as e:
        logging.error(f"Database error during login for {email}: {e}")
        return jsonify({"error": "An internal error occurred"}), 500
    finally:
        cursor.close()
        conn.close()


@app.route('/api/get_live_data')
def get_live_data():
    """
    Fetches live trade data for a specific timestamp.
    """
    query_timestamp = request.args.get('timestamp')
    if not query_timestamp:
        return jsonify({"error": "A 'timestamp' query parameter is required."}), 400

    results = []
    for symbol, paths in STOCKS.items():
        try:
            df = pd.read_csv(paths['live'])
            df['timestamp'] = df['timestamp'].astype(str)
            matched_data = df[df['timestamp'] == query_timestamp]
            if not matched_data.empty:
                stock_data = matched_data.to_dict('records')[0]
                stock_data['symbol'] = symbol
                results.append(stock_data)
        except FileNotFoundError:
            logging.error(
                f"Live data file not found for {symbol} at path: {paths['live']}")
        except Exception as e:
            logging.error(
                f"An error occurred processing live data for {symbol}: {e}")
    return jsonify(results)


@app.route('/api/historical/<stock_symbol>')
def get_historical_data(stock_symbol):
    """
    Fetches historical closing prices for a given stock symbol.
    """
    stock_symbol_upper = stock_symbol.upper()
    logging.info(
        f"Request received for historical data for symbol: {stock_symbol_upper}")

    stock_info = STOCKS.get(stock_symbol_upper)
    if not stock_info:
        logging.warning(
            f"Invalid stock symbol requested: {stock_symbol_upper}")
        return jsonify({"error": "Invalid stock symbol"}), 404

    try:
        df = pd.read_csv(stock_info['historical'])
        chart_data = {
            'labels': df['timestamp'].tolist(),
            'values': df['close'].tolist()
        }
        return jsonify(chart_data)
    except FileNotFoundError:
        logging.error(
            f"Historical data file not found for {stock_symbol_upper} at path: {stock_info['historical']}")
        return jsonify({"error": f"Historical data file not found for {stock_symbol_upper}"}), 404
    except Exception as e:
        logging.error(
            f"An error occurred processing historical data for {stock_symbol_upper}: {e}")
        return jsonify({"error": "An internal error occurred"}), 500

    # app.py


@app.route('/api/trades', methods=['GET', 'OPTIONS'])
@token_required
def get_trades(current_user_id):
    conn = get_db_connection()
    if conn is None:
        return jsonify({"error": "Database connection failed"}), 500

    cursor = conn.cursor(dictionary=True)
    try:
        # Fetch all trades for the user, most recent first
        cursor.execute(
            "SELECT symbol, trade_type, quantity, price, trade_time FROM trades WHERE user_id = %s ORDER BY trade_time DESC",
            (current_user_id,)
        )
        trades_raw = cursor.fetchall()

        # Convert Decimal and datetime objects for JSON serialization
        trades_clean = [
            {
                'symbol': t['symbol'],
                'trade_type': t['trade_type'],
                'quantity': t['quantity'],
                'price': float(t['price']),
                # Format datetime as string
                'trade_time': t['trade_time'].strftime('%Y-%m-%d %H:%M:%S')
            }
            for t in trades_raw
        ]
        return jsonify(trades_clean), 200

    except Exception as e:
        logging.error(
            f"Could not fetch trade history for user {current_user_id}: {e}")
        return jsonify({"error": "An unexpected internal error occurred"}), 500
    finally:
        cursor.close()
        conn.close()

# app.py


# app.py

# (Your NEWS_FILE_PATH variable should be here)
NEWS_FILE_PATH = get_path(
    'trade_data/simulation_news_data_July_1-Aug_30/simulated_July_news_2025.json')


# app.py

@app.route('/api/news', methods=['GET', 'OPTIONS'])
def get_news():
    if request.method == 'OPTIONS':
        return jsonify({'status': 'ok'}), 200

    sim_time_str = request.args.get('sim_time')
    if not sim_time_str or len(sim_time_str) < 8:
        return jsonify({'error': 'Missing or invalid sim_time parameter'}), 400
    
    # --- START OF FIX ---
    # Extract the date key (YYYYMMDD) from the simulation time
    target_date_key = sim_time_str[:8]
    # --- END OF FIX ---

    try:
        # We only need to load the file relevant to the month
        month = target_date_key[4:6]
        if month == '07':
            news_file = get_path('trade_data/simulation_news_data_July_1-Aug_30/simulated_July_news_2025.json')
        elif month == '08':
            news_file = get_path('trade_data/simulation_news_data_July_1-Aug_30/simulated_August_news_2025.json')
        else:
            return jsonify({'info': 'No news data for the selected month.'}), 200

        with open(news_file, 'r') as f:
            all_news_data = json.load(f)
        
        news_for_day = all_news_data.get(target_date_key, [])

        # Filter news to only include articles published up to the current simulation second
        published_news = [
            article for article in news_for_day 
            if article.get('time_published', '').replace('T', '') <= sim_time_str
        ]
        
        if not published_news:
            return jsonify({'info': f'No news for {target_date_key} as of this time.'}), 200

        # Now, create the text for the articles that have been published
        articles_to_send = []
        for article in published_news:
            title = article.get('title', 'No Title')
            topics = article.get('topics', [])
            sentiments = article.get('ticker_sentiment', [])

            topics_str = "Relevant Topics: " + ", ".join([t.get('topic', 'N/A') for t in topics])
            sentiments_str = "Ticker Sentiment: " + ", ".join([
                f"{s.get('ticker', 'N/A')} is rated {s.get('ticker_sentiment_label', 'N/A').lower()}" for s in sentiments])
            
            summary_content = f"{title}\n\n{topics_str}\n{sentiments_str}"
            
            articles_to_send.append({
                'title': title,
                'summary_text': summary_content,
                # Add other data the frontend might need
                'time_published': article.get('time_published', '').replace('T', ''),
                'ticker_sentiment': sentiments
            })
        
        # Sort by time, most recent first, to ensure the latest news is at the top
        articles_to_send.sort(key=lambda x: x['time_published'], reverse=True)

        return jsonify(articles_to_send)
    except FileNotFoundError:
        logging.error(f"News file not found.")
        return jsonify({"error": "News data file not available"}), 404
    except Exception as e:
        logging.error(f"Error processing news file: {e}")
        return jsonify({"error": "Failed to load news"}), 500

@app.route('/api/news/summarize', methods=['POST', 'OPTIONS'])
def summarize_news():
    if request.method == 'OPTIONS':
        return jsonify({'status': 'ok'}), 200

    if not os.getenv("GEMINI_API_KEY"):
        return jsonify({"error": "AI Service is not configured"}), 503

    data = request.get_json()
    article_text = data.get('article_text')
    tickers = data.get('tickers', [])  # Expecting a list of tickers from frontend
    sim_time = data.get('sim_time')    # Expecting sim_time from frontend for price lookup
    if not article_text:
        return jsonify({"error": "Article text is missing"}), 400

    # --- Fetch recent price data for tickers ---
    price_context = ""
    if tickers and sim_time:
        import pandas as pd
        sim_date = sim_time[:8]
        sim_hour = sim_time[8:10]
        sim_min = sim_time[10:12]
        sim_sec = sim_time[12:14]
        sim_dt_str = f"{sim_date[:4]}-{sim_date[4:6]}-{sim_date[6:8]}"
        sim_time_str = f"{sim_hour}:{sim_min}:{sim_sec}"
        sim_full_str = f"{sim_dt_str} {sim_hour}:{sim_min}:00"
        for ticker in tickers:
            csv_map = {
                'AAPL': 'simulated_AAPL_live.csv',
                'GOOG': 'simulated_GOOG_live.csv',
                'MSFT': 'simulated_MSFT_live.csv',
                'TSLA': 'simulated_TSLA_live.csv',
                'WMT': 'simulated_WMT_live.csv',
                'UL': 'simulated_UL_live.csv',
                'IBM': 'simulated_IBM_live.csv',
            }
            csv_file = csv_map.get(ticker)
            if not csv_file:
                continue
            csv_path = os.path.join(BASE_DIR, 'trade_data', 'simulation_price_data_July_1-Aug_30', csv_file)
            try:
                df = pd.read_csv(csv_path)
                # Find the last price up to sim_time
                df['timestamp'] = pd.to_datetime(df['timestamp'], errors='coerce')
                sim_dt = pd.to_datetime(f"{sim_dt_str} {sim_hour}:{sim_min}:00")
                df = df[df['timestamp'] <= sim_dt]
                last_row = df.iloc[-1] if not df.empty else None
                if last_row is not None:
                    price_context += f"{ticker} last price at {last_row['timestamp']}: open={last_row['open']}, close={last_row['close']}\n"
            except Exception as e:
                price_context += f"{ticker} price data unavailable.\n"

    try:
        model = genai.GenerativeModel('gemini-1.5-flash-latest')
        prompt = f"""
        You are a financial analyst. Given the following news and recent price data, answer for a trader:
        ---
        News: {article_text}
        {price_context}
        ---
        1. For each stock mentioned, state if it is likely to go up, down, or stay neutral, and why.
        2. Which sector(s) are most affected?
        3. Predict the next price for each stock (based on news and recent prices).
        4. Summarize in 2-3 bullet points for a trader.
        """
        logging.info("Sending enhanced prompt to Gemini API...")
        response = model.generate_content(prompt)
        logging.info("Received response from Gemini API successfully.")
        return jsonify({'summary': response.text})

    except Exception as e:
        logging.error(f"Gemini API request failed with exception: {e}")
        return jsonify({"error": "Failed to generate AI summary."}), 500


if __name__ == '__main__':
    app.run(debug=True)
