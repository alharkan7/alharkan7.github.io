import argparse
import json
import os
import platform
import subprocess
import sys
from pathlib import Path
import psycopg2 # Added for PostgreSQL
from dotenv import load_dotenv # Added for .env file loading
import requests # Added for Vercel deploy hook

# Load .env file from the script's directory or current working directory
script_dir = Path(__file__).resolve().parent
dotenv_path_script_dir = script_dir / '.env'
dotenv_path_cwd = Path.cwd() / '.env'

if dotenv_path_script_dir.exists():
    load_dotenv(dotenv_path=dotenv_path_script_dir)
    print(f"Loaded .env file from {dotenv_path_script_dir}")
elif dotenv_path_cwd.exists():
    load_dotenv(dotenv_path=dotenv_path_cwd)
    print(f"Loaded .env file from {dotenv_path_cwd}")
else:
    print("Warning: .env file not found in script directory or current working directory. Relying on shell environment variables.", file=sys.stderr)

# Database Environment Variables - User needs to set these
DB_HOST = os.getenv("SUPABASE_DB_HOST")
DB_NAME = os.getenv("SUPABASE_DB_NAME", "postgres")
DB_USER = os.getenv("SUPABASE_DB_USER", "postgres")
DB_PASSWORD = os.getenv("SUPABASE_DB_PASSWORD")
DB_PORT = os.getenv("SUPABASE_DB_PORT", "5432")
DB_SSLMODE = os.getenv("SUPABASE_DB_SSLMODE", "require")
DB_CONNECT_TIMEOUT = os.getenv("SUPABASE_DB_CONNECT_TIMEOUT", "10")


def get_db_connection():
    """Creates a PostgreSQL connection using the configured Supabase settings."""
    print(f"Attempting to connect to database {DB_NAME} on {DB_HOST}:{DB_PORT}...")
    return psycopg2.connect(
        host=DB_HOST,
        dbname=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD,
        port=DB_PORT,
        sslmode=DB_SSLMODE,
        connect_timeout=DB_CONNECT_TIMEOUT,
    )

class DryRunConnection:
    """Keeps every write in one open transaction, so a dry run ends with a rollback and leaves nothing behind."""
    def __init__(self, connection):
        self.connection = connection
    def commit(self):
        pass
    def __getattr__(self, name):
        return getattr(self.connection, name)

def trigger_vercel_deploy(hook_url):
    """Triggers a Vercel deployment hook."""
    if not hook_url:
        print("Info: VERCEL_DEPLOY_HOOK_URL not set. Skipping Vercel build trigger.", file=sys.stderr)
        return
    try:
        print(f"Attempting to trigger Vercel deploy hook: {hook_url[:30]}... (URL truncated for safety)")
        response = requests.post(hook_url) # No data/payload needed for Vercel deploy hooks
        response.raise_for_status() # Raises an HTTPError for bad responses (4XX or 5XX)
        print(f"Vercel deploy hook triggered successfully. Status: {response.status_code}")
        # Example response from Vercel: {"job": {"id": "...", "state": "PENDING", "createdAt": ...}}
        print(f"Vercel response: {response.json()}")
    except requests.exceptions.RequestException as e:
        print(f"Error triggering Vercel deploy hook: {e}", file=sys.stderr)
    except json.JSONDecodeError as e:
        print(f"Error decoding Vercel deploy hook response: {e}. Response text: {response.text[:200]}", file=sys.stderr)

# Chrome keeps bookmarks saved to the Google account in AccountBookmarks and device-only ones in Bookmarks,
# in the same format. Both are read when both exist, because Chrome shows them together.
BOOKMARK_FILES = ("AccountBookmarks", "Bookmarks")

def get_chrome_bookmark_files():
    """Gets the bookmark files of the first Chrome profile that has any, based on the OS."""
    system = platform.system()
    base_path = None

    if system == "Windows":
        # Path: %LOCALAPPDATA%\Google\Chrome\User Data\Default\Bookmarks
        app_data = os.getenv('LOCALAPPDATA')
        if app_data:
            base_path = Path(app_data) / "Google" / "Chrome" / "User Data"
    elif system == "Darwin": # macOS
        # Path: ~/Library/Application Support/Google/Chrome/Default/Bookmarks
        home = Path.home()
        base_path = home / "Library" / "Application Support" / "Google" / "Chrome"
    elif system == "Linux":
        # Path: ~/.config/google-chrome/Default/Bookmarks
        home = Path.home()
        # Paths can vary: google-chrome, google-chrome-stable, chromium
        for browser in ["google-chrome", "google-chrome-stable", "chromium"]:
            potential_path = home / ".config" / browser
            if potential_path.exists():
                base_path = potential_path
                break
    else:
        return [] # Unsupported OS

    if not base_path or not base_path.exists():
        print(f"Error: Chrome User Data directory not found at expected location for {system}.", file=sys.stderr)
        return []

    def files_in(profile_path):
        found = []
        for file_name in BOOKMARK_FILES:
            candidate = profile_path / file_name
            if candidate.exists():
                print(f"Found {file_name} in profile '{profile_path.name}': {candidate}")
                found.append(candidate)
        return found

    # 1. Check Default profile first
    found = files_in(base_path / "Default")

    # 2. If not in Default, check other Profile directories
    if not found:
        print("Bookmarks not found in Default profile, checking other profiles (Profile 1, Profile 2, etc.)...")
        try:
            profiles = sorted(
                (item for item in base_path.iterdir() if item.is_dir() and item.name.startswith("Profile ")),
                key=lambda item: int(item.name.rsplit(" ", 1)[-1]) if item.name.rsplit(" ", 1)[-1].isdigit() else 0
            )
            for profile_path in profiles:
                found = files_in(profile_path)
                if found:
                    break
        except OSError as e:
            print(f"Error scanning profile directories: {e}", file=sys.stderr)
            # Continue execution, maybe Default was the only one intended

    if not found:
        print("No Bookmarks file found in Default or other Profile directories.", file=sys.stderr)
    return found

def load_roots(bookmark_files):
    """The bookmark roots of every file, with the children of the same root gathered in one list."""
    roots = {}
    for bookmark_file in bookmark_files:
        try:
            with open(bookmark_file, 'r', encoding='utf-8') as f:
                bookmarks_data = json.load(f)
        except json.JSONDecodeError as e:
            raise SystemExit(f"Error reading or parsing the bookmarks file {bookmark_file}: {e}")
        except IOError as e:
            raise SystemExit(f"Error opening the bookmarks file {bookmark_file}: {e}")

        file_roots = bookmarks_data.get('roots')
        if not file_roots or not isinstance(file_roots, dict):
            raise SystemExit(f"Error: 'roots' key not found or is not a dictionary in bookmarks file {bookmark_file}.")
        for root_key, root_node in file_roots.items():
            merged = roots.setdefault(root_key, {**root_node, 'children': []})
            merged['children'].extend(root_node.get('children', []))
    return roots

def extract_bookmarks(node, allowed_folders, inside_published=False):
    """Recursively extracts bookmarks. A folder on the list is published with everything inside it."""
    if not isinstance(node, dict):
        return None

    node_type = node.get('type')
    node_name = node.get('name')

    if node_type == 'url':
        # Keep URL if its parent folder was published (this is determined by the caller)
        if 'name' in node and 'url' in node:
            output = {'type': 'url', 'name': node.get('name'), 'url': node.get('url')}
            if 'date_added' in node: output['date_added'] = node.get('date_added')
            return output
        else:
            return None # Skip malformed URL entries

    elif node_type == 'folder':
        # Only process this folder if its name is on the list, or if it already sits inside one that is
        if node_name in allowed_folders or inside_published:
            if 'children' in node:
                processed_children = []
                for child in node.get('children', []):
                    # Recursively call for children. Everything below a published folder is published too.
                    processed_child = extract_bookmarks(child, allowed_folders, True)
                    if processed_child:
                        processed_children.append(processed_child)

                # Construct the output for the published folder
                output = {'type': 'folder', 'name': node_name, 'children': processed_children}
                if 'date_added' in node: output['date_added'] = node.get('date_added')
                return output
            else:
                 # Skip malformed folder entries even if name matches
                 return None
        else:
            # Outside the published folders, return None to prune this branch
            return None
    else:
        # Unknown type, ignore
        return None

# Global counters and sets for reporting and sync logic
newly_added_count_global = 0
processed_count_global = 0
deleted_count_global = 0 # New counter for deletions
processed_paths_this_run = set() # New set to track all valid paths from current Chrome run

def insert_or_get_id(node_data, parent_id_in_db, parent_full_path, source_key, existing_paths_in_db_set, cursor, connection):
    """
    Inserts a bookmark/folder if it doesn't exist based on its path, or gets its ID if it exists.
    Updates existing_paths_in_db_set, newly_added_count_global, and processed_paths_this_run.
    """
    global newly_added_count_global, processed_paths_this_run

    node_name = node_data.get('name')
    node_type = node_data.get('type')
    node_url = node_data.get('url', None)
    node_date_added = node_data.get('date_added')
    if node_date_added is not None:
        try:
            node_date_added = int(node_date_added)
        except ValueError:
            print(f"Warning: Could not convert date_added '{node_date_added}' to int for '{node_name}'. Setting to NULL.", file=sys.stderr)
            node_date_added = None

    current_full_path = f"{parent_full_path}>>{node_name}" if parent_full_path else node_name
    item_db_id = None

    if current_full_path in existing_paths_in_db_set:
        try:
            cursor.execute("SELECT id FROM chrome_bookmarks WHERE path = %s", (current_full_path,))
            result = cursor.fetchone()
            if result:
                item_db_id = result[0]
                processed_paths_this_run.add(current_full_path) # Mark as processed this run
            else:
                print(f"Info: Path '{current_full_path}' was in initial DB set but no ID found. Attempting insert.", file=sys.stderr)
        except psycopg2.Error as e:
            print(f"Error fetching ID for existing path '{current_full_path}': {e}. Attempting insert.", file=sys.stderr)
            connection.rollback()
    
    if item_db_id is None:
        sql = """
            INSERT INTO chrome_bookmarks (name, type, url, date_added, parent_id, source, path, parent_path)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (path) DO UPDATE SET
                name = EXCLUDED.name,
                type = EXCLUDED.type,
                url = EXCLUDED.url,
                date_added = EXCLUDED.date_added,
                parent_id = EXCLUDED.parent_id,
                source = EXCLUDED.source,
                parent_path = EXCLUDED.parent_path
            RETURNING id, (xmax = 0);
        """
        try:
            cursor.execute(sql, (
                node_name, node_type, node_url, node_date_added,
                parent_id_in_db, source_key, current_full_path,
                parent_full_path if parent_full_path else None
            ))
            result = cursor.fetchone()
            item_db_id = result[0]
            was_inserted = result[1] 
            
            if was_inserted:
                 newly_added_count_global += 1
            
            existing_paths_in_db_set.add(current_full_path) # Add to set of paths known to be in DB (either old or new)
            processed_paths_this_run.add(current_full_path) # Mark as processed this run

        except psycopg2.Error as e:
            print(f"Database error (INSERT/UPDATE) for '{current_full_path}': {e}", file=sys.stderr)
            connection.rollback()
            raise 
    
    return item_db_id

def process_filtered_structure_for_db(node_data, parent_id_in_db, parent_full_path, source_key, existing_paths_in_db_set, cursor, connection):
    """
    Recursively traverses the filtered bookmark structure and inserts items into the database.
    node_data comes from the output of extract_bookmarks.
    """
    global processed_count_global
    processed_count_global += 1

    current_item_db_id = None
    node_name = node_data.get('name') # For constructing the child's parent_full_path

    current_item_db_id = insert_or_get_id(node_data, parent_id_in_db, parent_full_path, source_key, existing_paths_in_db_set, cursor, connection)

    if node_data.get('type') == 'folder' and current_item_db_id is not None:
        # Construct the parent_full_path for children of *this* node
        childrens_parent_path = f"{parent_full_path}>>{node_name}" if parent_full_path else node_name
        for child_node in node_data.get('children', []):
            process_filtered_structure_for_db(child_node, current_item_db_id, 
                                             childrens_parent_path,
                                             source_key, existing_paths_in_db_set, cursor, connection)

def main(dry_run=False):
    global newly_added_count_global, processed_count_global, deleted_count_global, processed_paths_this_run
    newly_added_count_global = 0
    processed_count_global = 0
    deleted_count_global = 0 
    processed_paths_this_run = set()

    if not DB_HOST or not DB_PASSWORD:
        print("Error: Database credentials (SUPABASE_DB_HOST, SUPABASE_DB_PASSWORD) not set in environment variables.", file=sys.stderr)
        sys.exit(1)

    bookmark_files = get_chrome_bookmark_files()
    # output_filename = "chrome_bookmarks.json" # No longer primary output
    # script_dir = Path(__file__).parent.resolve()
    # output_path = script_dir / output_filename # No longer primary output

    # The top-level Chrome folders published on the site, matching the list in src/pages/bookmarks.astro.
    allowed_folders = {
        "AI",
        "Tech & Engineering",
        "Data Science & Machine Learning",
        "Startups & Business",
        "Research",
        "Design & Creative",
        "Education",
        "Journalism",
        "Scholarships",
        "Universities",
        "Archive",
        "Web3"
    }

    if not bookmark_files:
        print("Error: Could not automatically locate a Chrome bookmarks file.", file=sys.stderr)
        print("Please ensure Chrome is installed and check your profile directories.", file=sys.stderr)
        sys.exit(1)

    conn = None
    rows_before = None
    sync_failed = False
    try:
        conn = get_db_connection()
        if dry_run:
            conn = DryRunConnection(conn)
        cur = conn.cursor()
        print("Successfully connected to the database.")
        if dry_run:
            cur.execute("SELECT count(*) FROM chrome_bookmarks")
            rows_before = cur.fetchone()[0]
            print(f"Dry run: the database has {rows_before} rows. Nothing will be saved.")

        existing_db_paths = set()
        try:
            cur.execute("SELECT path FROM chrome_bookmarks")
            for row in cur.fetchall():
                if row[0] is not None: # Paths can be NULL if there was an issue
                    existing_db_paths.add(row[0])
            print(f"Fetched {len(existing_db_paths)} existing bookmark paths from the database.")
        except psycopg2.Error as e:
            print(f"Error fetching existing bookmarks: {e}", file=sys.stderr)
            if conn: conn.close()
            sys.exit(1)
        
        roots = load_roots(bookmark_files)

        # This structure will hold the filtered bookmarks, similar to the old structured_bookmarks
        filtered_roots_for_db_processing = {}
        source_keys_processed_this_run = [] # Track which roots we are managing

        for root_key, root_node_from_chrome in roots.items():
            if root_node_from_chrome and root_node_from_chrome.get('type') == 'folder':
                current_root_data = {
                    'type': 'folder',
                    'name': root_node_from_chrome.get('name', root_key),
                    'date_added': root_node_from_chrome.get('date_added'),
                    'children': []
                }
                if 'children' in root_node_from_chrome:
                    for child_of_root in root_node_from_chrome.get('children', []):
                        processed_child = extract_bookmarks(child_of_root, allowed_folders)
                        if processed_child:
                            current_root_data['children'].append(processed_child)
                
                if current_root_data['name']:
                     filtered_roots_for_db_processing[root_key] = current_root_data
                     if root_key not in source_keys_processed_this_run: # Ensure we only add once
                         source_keys_processed_this_run.append(root_key)
            else:
                print(f"Skipping root '{root_key}' as it's not a valid folder or is missing.", file=sys.stderr)

        if not filtered_roots_for_db_processing:
            print("Warning: No valid bookmark roots found or all were empty after initial processing.", file=sys.stderr)
        else:
            for root_source_key, root_data_to_insert in filtered_roots_for_db_processing.items():
                print(f"\nProcessing and syncing bookmarks for root: {root_data_to_insert.get('name')} (Source: {root_source_key})")
                try:
                    process_filtered_structure_for_db(
                        node_data=root_data_to_insert,
                        parent_id_in_db=None,
                        parent_full_path=None, 
                        source_key=root_source_key,
                        existing_paths_in_db_set=existing_db_paths, 
                        cursor=cur,
                        connection=conn
                    )
                    conn.commit() 
                    print(f"Successfully processed and committed root: {root_data_to_insert.get('name')}")
                except Exception as e:
                    print(f"Critical error while processing root '{root_data_to_insert.get('name')}' : {e}. Rolling back changes for this root.", file=sys.stderr)
                    conn.rollback()
                    raise
        
        # --- Deletion Logic ---
        if source_keys_processed_this_run:
            print("\n--- Starting Deletion Sync ---")
            db_paths_for_managed_sources = set()
            try:
                cur.execute("SELECT path FROM chrome_bookmarks WHERE source = ANY(%s)", (source_keys_processed_this_run,))
                for row in cur.fetchall():
                    if row[0] is not None:
                        db_paths_for_managed_sources.add(row[0])
                print(f"Fetched {len(db_paths_for_managed_sources)} paths from DB for managed sources: {source_keys_processed_this_run}")

                paths_to_delete = db_paths_for_managed_sources - processed_paths_this_run
                
                if paths_to_delete:
                    print(f"Found {len(paths_to_delete)} orphaned paths to delete.")
                    # Example: print first 5 paths to be deleted for logging
                    # for i, p_del in enumerate(list(paths_to_delete)[:5]):
                    #     print(f"  Preview delete: {p_del}")
                    # if len(paths_to_delete) > 5:
                    #     print(f"  ...and {len(paths_to_delete) - 5} more.")
                    if dry_run:
                        for path_to_del in sorted(paths_to_delete)[:20]:
                            print(f"  Dry run: would delete '{path_to_del}'")
                        if len(paths_to_delete) > 20:
                            print(f"  ...and {len(paths_to_delete) - 20} more.")

                    for path_to_del in paths_to_delete:
                        try:
                            # Ensure deletion is only for managed sources to be safe
                            cur.execute("DELETE FROM chrome_bookmarks WHERE path = %s AND source = ANY(%s)", 
                                        (path_to_del, source_keys_processed_this_run))
                            if cur.rowcount > 0:
                                deleted_count_global += cur.rowcount
                        except psycopg2.Error as e_del:
                            print(f"Error deleting path '{path_to_del}': {e_del}", file=sys.stderr)
                            conn.rollback() # Rollback this specific deletion attempt
                            raise
                    
                    if deleted_count_global > 0: # Only commit if actual deletions happened
                        conn.commit()
                        print(f"Committed deletion of {deleted_count_global} orphaned items.")
                    else:
                        # This could happen if rowcount was 0 for all attempted deletions or errors occurred
                        print("No items were confirmed deleted in this batch (or errors occurred during deletion attempts).")
                else:
                    print("No orphaned paths found. Database is in sync with current Chrome bookmarks for managed sources.")

            except psycopg2.Error as e_sync:
                print(f"Error during deletion sync phase: {e_sync}", file=sys.stderr)
                conn.rollback()
                raise
        else:
            print("\nSkipping deletion sync as no bookmark sources were processed in this run.")

        print("\n--- Sync Summary ---")
        print(f"Total items processed from Chrome data (after filtering): {processed_count_global}")
        print(f"New items added to the database: {newly_added_count_global}")
        print(f"Items deleted from the database: {deleted_count_global}") # New summary line
        if dry_run:
            cur.execute("SELECT count(*) FROM chrome_bookmarks")
            print(f"Dry run: the database would go from {rows_before} rows to {cur.fetchone()[0]}.")
        
        if processed_count_global == 0 and newly_added_count_global == 0 and deleted_count_global == 0:
             if not any(filtered_roots_for_db_processing.values()):
                 print("No bookmarks matched the allowed folder names or roots were empty.")
             else:
                 print("All found and filtered bookmarks were already present in the database.")

    except psycopg2.Error as e:
        print(f"Database connection or operational error: {e}", file=sys.stderr)
        sync_failed = True
        if conn:
            conn.rollback() # Rollback any pending transaction
    except Exception as e:
        print(f"An unexpected error occurred: {e}", file=sys.stderr)
        sync_failed = True
        if conn:
            conn.rollback()
    finally:
        if conn:
            if dry_run:
                conn.rollback() # Throw away everything this dry run wrote
            conn.close()
            print("Database connection closed.")

        if sync_failed:
            print("\nBookmark sync failed. Skipping Vercel build trigger.", file=sys.stderr)
            sys.exit(1)
        elif dry_run:
            print("\nDry run: nothing was saved and no deployment was triggered.")
        else:
            # Trigger Vercel build if any changes were made
            changes_made = newly_added_count_global > 0 or deleted_count_global > 0

            if changes_made:
                vercel_hook_url = os.getenv("VERCEL_DEPLOY_HOOK_URL")
                if vercel_hook_url:
                    print("\nAttempting to trigger Vercel deployment...")
                    trigger_vercel_deploy(vercel_hook_url)
                else:
                    print("\nInfo: VERCEL_DEPLOY_HOOK_URL not set in environment. Skipping Vercel build trigger despite changes.", file=sys.stderr)
            else:
                print("\nNo changes detected in database. Skipping Vercel build trigger.")

def start_collection_enrichment():
    worker = script_dir.parent / "collection-enrichment" / "enrich.py"
    state_dir = Path(os.environ.get("XDG_STATE_HOME") or Path.home() / ".local/state")
    log_path = state_dir / "collection-enrichment" / "chrome.log"
    try:
        log_path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        with log_path.open("a") as log:
            subprocess.Popen(
                [sys.executable, "-u", str(worker), "--source", "chrome_bookmarks", "--source", "reading_list"],
                stdin=subprocess.DEVNULL, stdout=log, stderr=log, start_new_session=True,
            )
        print(f"Collection enrichment started in the background. Log: {log_path}")
    except OSError as error:
        print(f"Could not start collection enrichment: {error}", file=sys.stderr)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Sync the published Chrome bookmark folders into Supabase.")
    parser.add_argument("--dry-run", action="store_true", help="report what a run would change, then undo it")
    args = parser.parse_args()
    main(args.dry_run)
    if not args.dry_run:
        start_collection_enrichment()
