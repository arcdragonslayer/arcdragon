<?php
/* ============================================================
   ARCDRAGON SLAYER — REAL-TIME MULTIPLAYER (PHP polling)
   ------------------------------------------------------------
   One endpoint the client calls every ~1.3s:
     POST api/mp.php  {cid,name,zone,x,z,yaw,look,color, say?, since?, leave?}
       -> { ok, online, players:[ {cid,name,x,z,yaw,look} ... same zone ],
                       chat:[ {id,cid,name,color,text} ... newer than `since` ] }
   Presence older than 8s is pruned, so `online` + `players` are LIVE.
   Needs the DB (config.php). Without it the client silently falls back to solo.
   ============================================================ */
require __DIR__.'/config.php';
$m = db();
$b = body();

$cid = preg_replace('/[^A-Za-z0-9_\-]/','', substr((string)($b['cid'] ?? ''), 0, 32));
if ($cid === '') out(['ok'=>false,'error'=>'cid']);

// leaving the game → drop my presence immediately
if (!empty($b['leave'])) {
  $st=$m->prepare('DELETE FROM mp_players WHERE cid=?'); $st->bind_param('s',$cid); $st->execute();
  out(['ok'=>true,'left'=>true]);
}

$name = mb_substr(trim((string)($b['name'] ?? 'SLAYER')), 0, 16); if($name==='') $name='SLAYER';
$zone = preg_replace('/[^A-Za-z0-9_\-]/','', substr((string)($b['zone'] ?? 'plaza'), 0, 24)); if($zone==='') $zone='plaza';
$x = (float)($b['x'] ?? 0); $z = (float)($b['z'] ?? 0); $yaw = (float)($b['yaw'] ?? 0);
$look = mb_substr((string)($b['look'] ?? ''), 0, 255);
$since = (int)($b['since'] ?? 0);
$say = isset($b['say']) ? mb_substr(trim((string)$b['say']), 0, 200) : '';

// 1) upsert my presence (seen auto-updates)
$st = $m->prepare('INSERT INTO mp_players (cid,name,zone,x,z,yaw,look) VALUES (?,?,?,?,?,?,?)
  ON DUPLICATE KEY UPDATE name=VALUES(name),zone=VALUES(zone),x=VALUES(x),z=VALUES(z),yaw=VALUES(yaw),look=VALUES(look),seen=CURRENT_TIMESTAMP');
$st->bind_param('sssddds',$cid,$name,$zone,$x,$z,$yaw,$look); $st->execute();

// 2) post a chat line (if any) — rate-limited to ~1/sec per session, then trim old chat
if ($say !== '') {
  $color = preg_replace('/[^#0-9a-fA-F]/','', substr((string)($b['color'] ?? '#16f4d0'), 0, 9)); if($color==='') $color='#16f4d0';
  // anti-spam: only insert if this session hasn't chatted in the last second (keeps mp_chat bounded)
  $st = $m->prepare('INSERT INTO mp_chat (cid,name,color,text)
     SELECT ?,?,?,? FROM DUAL
     WHERE NOT EXISTS (SELECT 1 FROM mp_chat WHERE cid=? AND created > (NOW() - INTERVAL 1 SECOND))');
  $st->bind_param('sssss',$cid,$name,$color,$say,$cid); $st->execute();
  // deterministic, cheap cleanup (no random / no nested subquery): drop chat older than 2 hours
  $m->query('DELETE FROM mp_chat WHERE created < (NOW() - INTERVAL 2 HOUR)');
}

// 3) prune stale presence (>8s)
$m->query('DELETE FROM mp_players WHERE seen < (NOW() - INTERVAL 8 SECOND)');

// 4) other live players in my zone
$players = [];
$st = $m->prepare('SELECT cid,name,x,z,yaw,look FROM mp_players WHERE cid<>? AND zone=? AND seen >= (NOW() - INTERVAL 8 SECOND) ORDER BY seen DESC LIMIT 60');
$st->bind_param('ss',$cid,$zone); $st->execute(); $r=$st->get_result();
while ($row=$r->fetch_assoc()) $players[] = ['cid'=>$row['cid'],'name'=>$row['name'],'x'=>(float)$row['x'],'z'=>(float)$row['z'],'yaw'=>(float)$row['yaw'],'look'=>$row['look']];

// 5) total online (all zones, live)
$online = 0; $rr = $m->query('SELECT COUNT(*) c FROM mp_players WHERE seen >= (NOW() - INTERVAL 8 SECOND)');
if ($rr) { $online = (int)$rr->fetch_assoc()['c']; }

// 6) chat: newer than `since` (or the last 15 on first sync)
$chat = [];
if ($since > 0) {
  $st = $m->prepare('SELECT id,cid,name,color,text FROM mp_chat WHERE id>? ORDER BY id ASC LIMIT 40');
  $st->bind_param('i',$since); $st->execute();
} else {
  $st = $m->prepare('SELECT id,cid,name,color,text FROM mp_chat ORDER BY id DESC LIMIT 15'); $st->execute();
}
$r = $st->get_result();
while ($row=$r->fetch_assoc()) $chat[] = ['id'=>(int)$row['id'],'cid'=>$row['cid'],'name'=>$row['name'],'color'=>$row['color'],'text'=>$row['text']];
if ($since <= 0) $chat = array_reverse($chat);   // chronological order

out(['ok'=>true,'online'=>$online,'players'=>$players,'chat'=>$chat]);
