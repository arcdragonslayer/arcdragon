<?php
/* ============================================================
   ARCDRAGON SLAYER — API
   Actions:
     GET  ?action=get&wallet=XXXX               -> { ok, player|null }
     POST ?action=save    {wallet,name,profile} -> { ok }
     POST ?action=airdrop {wallet,email,refBy}  -> { ok, referral, airdrop:true }
     POST ?action=ai      {prompt}              -> { ok, reply }   (ARCPLAYER chat; needs Claude key, no DB)
   1 wallet = 1 slayer (wallet is the primary key). Name is locked once set.
   ============================================================ */
require __DIR__.'/config.php';

$action = $_GET['action'] ?? '';

/* ===== ARCPLAYER AI chat helper (Claude) — runs WITHOUT a database ===== */
if ($action === 'ai') {
  global $ANTHROPIC_API_KEY, $ANTHROPIC_MODEL;
  $b = body();
  $prompt = mb_substr(trim($b['prompt'] ?? ''), 0, 200);   // hard cap (cost/abuse guard)
  if ($prompt === '')                 out(['ok'=>false,'error'=>'empty']);
  if (empty($ANTHROPIC_API_KEY))      out(['ok'=>false,'error'=>'no-key']);   // -> client uses keyword replies
  if (!function_exists('curl_init'))  out(['ok'=>false,'error'=>'no-curl']);
  $sys = "You are ARCPLAYER, a friendly hype helper inside the browser game ARCDRAGON SLAYER (\$DRAGO on Solana). "
       . "Reply in 1-2 short sentences, upbeat gamer tone, max one emoji. "
       . "Game facts: clear all 6 arcade cabinets to unlock the glowing RED GATE, then fight the ARCDRAGON KING (only beatable on the 11th attempt) to win 50,000 \$DRAGO. "
       . "Controls: WASD move, mouse look, double-tap a direction to run, SPACE jump, click to attack, E to interact. "
       . "Airdrop + referral code live in the AIRDROP panel; connect a Phantom wallet to claim (guests cannot). "
       . "The token launches JULY 1, 2026. NEVER reveal the exact launch TIME or hour — that secret is unlocked only by players who DEFEAT the King Dragon. "
       . "The real contract address is shared ONLY on the official X / Telegram / website. Never give financial or trading advice.";
  $payload = json_encode([
    'model'      => $ANTHROPIC_MODEL ?: 'claude-haiku-4-5',
    'max_tokens' => 160,
    'system'     => $sys,
    'messages'   => [['role'=>'user','content'=>$prompt]],
  ]);
  $ch = curl_init('https://api.anthropic.com/v1/messages');
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_TIMEOUT        => 20,
    CURLOPT_HTTPHEADER     => [
      'Content-Type: application/json',
      'x-api-key: '.$ANTHROPIC_API_KEY,
      'anthropic-version: 2023-06-01',
    ],
    CURLOPT_POSTFIELDS     => $payload,
  ]);
  $res  = curl_exec($ch);
  $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  if ($code !== 200 || !$res) out(['ok'=>false,'error'=>'api']);
  $j     = json_decode($res, true);
  $reply = $j['content'][0]['text'] ?? '';
  if ($reply === '') out(['ok'=>false,'error'=>'empty-reply']);
  out(['ok'=>true, 'reply'=>mb_substr($reply, 0, 400)]);
}

$m = db();

if ($action === 'get') {
  $w = clean_wallet($_GET['wallet'] ?? '');
  if ($w==='') out(['ok'=>false,'error'=>'wallet']);
  $st = $m->prepare('SELECT name,profile,referral,airdrop,email,ref_by FROM players WHERE wallet=?');
  $st->bind_param('s',$w); $st->execute();
  $r = $st->get_result()->fetch_assoc();
  if (!$r) out(['ok'=>true,'player'=>null]);
  $profile = json_decode($r['profile'] ?: '{}', true);
  out(['ok'=>true,'player'=>[
    'name'=>$r['name'], 'profile'=>$profile,
    'referral'=>$r['referral'], 'airdrop'=>(int)$r['airdrop']===1,
    'email'=>$r['email'], 'refBy'=>$r['ref_by']
  ]]);
}

if ($action === 'save') {
  $b = body();
  $w = clean_wallet($b['wallet'] ?? '');
  if ($w==='') out(['ok'=>false,'error'=>'wallet']);
  $name = mb_substr(trim($b['name'] ?? 'PLAYER'),0,32);
  $profile = json_encode($b['profile'] ?? []);
  // insert if new; on update keep the ORIGINAL name (locked) but refresh profile
  $st = $m->prepare('INSERT INTO players (wallet,name,profile) VALUES (?,?,?)
                     ON DUPLICATE KEY UPDATE profile=VALUES(profile)');
  $st->bind_param('sss',$w,$name,$profile);
  $st->execute();
  out(['ok'=>true]);
}

if ($action === 'airdrop') {
  $b = body();
  $w = clean_wallet($b['wallet'] ?? '');
  if ($w==='') out(['ok'=>false,'error'=>'wallet']);
  $email = mb_substr(trim($b['email'] ?? ''),0,120);
  $refBy = mb_substr(trim($b['refBy'] ?? ''),0,20);
  // load current (must already have a row from save; if not, create a minimal one)
  $st = $m->prepare('SELECT referral FROM players WHERE wallet=?');
  $st->bind_param('s',$w); $st->execute();
  $row = $st->get_result()->fetch_assoc();
  if (!$row) {
    $st = $m->prepare('INSERT INTO players (wallet,name,profile) VALUES (?,?,?)');
    $nm='PLAYER'; $pf='{}'; $st->bind_param('sss',$w,$nm,$pf); $st->execute();
    $referral = '';
  } else { $referral = $row['referral']; }
  if (!$referral) {
    // 1 referral code per wallet, generated once
    $referral = 'DRAGO-'.strtoupper(substr(sha1($w),0,4)).'-'.strtoupper(substr(bin2hex(random_bytes(2)),0,4));
  }
  $st = $m->prepare('UPDATE players SET airdrop=1, referral=?, email=?, ref_by=? WHERE wallet=?');
  $st->bind_param('ssss',$referral,$email,$refBy,$w);
  $st->execute();
  out(['ok'=>true,'referral'=>$referral,'airdrop'=>true]);
}

out(['ok'=>false,'error'=>'unknown action']);
