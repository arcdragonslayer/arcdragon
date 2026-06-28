<?php
/* ============================================================
   ARCDRAGON SLAYER — backend config  (Hostinger shared hosting)
   ============================================================
   FILL IN THE BLANKS BELOW, then upload. Until it's configured the
   game still runs fully on localStorage, so nothing ever breaks.

   ── DATABASE (for 1-wallet=1-slayer profiles + airdrop/referral) ──
   1) hPanel → Databases → MySQL Databases: create a database AND a
      user (Hostinger prefixes both with u123456_...), then assign the
      user to the database.
   2) Open phpMyAdmin for that DB and import  api/schema.sql  once.
   3) Paste DB_NAME / DB_USER / DB_PASS below. DB_HOST stays 'localhost'.

   ── CLAUDE / ANTHROPIC (optional — makes ARCPLAYER chat AI-powered) ──
   Paste a key from https://console.anthropic.com into ANTHROPIC_API_KEY.
   Leave it '' to keep ARCPLAYER on the built-in keyword replies.
   ============================================================ */

// keep PHP notices/warnings out of the JSON responses in production
error_reporting(0);
ini_set('display_errors', '0');   // set to '1' only while debugging setup

/* ===================== 1) DATABASE ===================== */
$DB_HOST = 'localhost';
$DB_NAME = 'YOUR_DB_NAME';       // e.g. u123456_arcdragon   ← fill in
$DB_USER = 'YOUR_DB_USER';       // e.g. u123456_arcdragon   ← fill in
$DB_PASS = 'YOUR_DB_PASSWORD';   //                          ← fill in

/* ===================== 2) CLAUDE API =================== */
$ANTHROPIC_API_KEY = '';                 // ← paste your Claude/Anthropic key ('' = AI off, keyword replies)
$ANTHROPIC_MODEL   = 'claude-haiku-4-5'; // fast + cheap for short in-game chat replies

// allow the game (any origin) to call the API
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

function db() {
  global $DB_HOST,$DB_NAME,$DB_USER,$DB_PASS;
  $m = @new mysqli($DB_HOST,$DB_USER,$DB_PASS,$DB_NAME);
  if ($m->connect_errno) { echo json_encode(['ok'=>false,'error'=>'db']); exit; }
  $m->set_charset('utf8mb4');
  return $m;
}
function body() { $j = json_decode(file_get_contents('php://input'), true); return is_array($j)?$j:[]; }
function out($d) { echo json_encode($d); exit; }
function clean_wallet($w){ return preg_replace('/[^A-Za-z0-9_\\-]/','', (string)$w); }
