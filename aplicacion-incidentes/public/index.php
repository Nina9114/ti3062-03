<?php
declare(strict_types=1);
session_set_cookie_params(['httponly'=>true,'samesite'=>'Lax','secure'=>!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off']);
session_start();
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
header('Cache-Control: no-store');
function h(string|int|null $v): string { return htmlspecialchars((string)$v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function field(string $key): string { $v=$_POST[$key]??''; return is_string($v)?trim($v):''; }
function length(string $v): int { return function_exists('mb_strlen')?mb_strlen($v,'UTF-8'):strlen($v); }
$priorities=['Baja','Media','Alta','Crítica'];
$statuses=['Abierto','En revisión','Resuelto'];
$categories=['Acceso','Red','Equipo','Software','Seguridad','Otro'];
$_SESSION['csrf'] ??= bin2hex(random_bytes(32));
$error=''; $notice=$_SESSION['notice']??''; unset($_SESSION['notice']);
$rows=[]; $counts=['total'=>0,'open'=>0,'review'=>0,'resolved'=>0]; $pdo=null;
try {
    $cfg=require '/etc/incidenttrack/database.php';
    $pdo=new PDO('mysql:host='.$cfg['host'].';port=3306;dbname=ti3062_03;charset=utf8mb4',$cfg['user'],$cfg['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
} catch(Throwable $e) { error_log('IncidentTrack: database connection unavailable'); $error='No se pudo conectar a la base de datos. Contacta a administración.'; http_response_code(503); }
if($pdo && $_SERVER['REQUEST_METHOD']==='POST') {
    try {
        if(!hash_equals($_SESSION['csrf'],field('csrf'))) throw new InvalidArgumentException('La sesión expiró. Recarga la página.');
        if(field('action')==='create') {
            $reporter=field('reporter'); $title=field('title'); $description=field('description'); $priority=field('priority'); $category=field('category');
            if(!$reporter || length($reporter)>100 || !$title || length($title)>150 || !$description || length($description)>2000 || !in_array($priority,$priorities,true) || !in_array($category,$categories,true)) throw new InvalidArgumentException('Revisa los campos y sus límites de longitud.');
            $pdo->beginTransaction();
            $stmt=$pdo->prepare('SELECT id FROM usuarios WHERE nombre=?'); $stmt->execute([$reporter]); $uid=$stmt->fetchColumn();
            if(!$uid) { try { $stmt=$pdo->prepare('INSERT INTO usuarios(nombre) VALUES (?)'); $stmt->execute([$reporter]); $uid=$pdo->lastInsertId(); } catch(PDOException $e) { if(($e->errorInfo[1]??0)!==1062) throw $e; $stmt=$pdo->prepare('SELECT id FROM usuarios WHERE nombre=? FOR UPDATE'); $stmt->execute([$reporter]); $uid=$stmt->fetchColumn(); if(!$uid) throw $e; } }
            $stmt=$pdo->prepare('INSERT INTO incidentes(usuario_id,titulo,descripcion,categoria,prioridad) VALUES (?,?,?,?,?)'); $stmt->execute([$uid,$title,$description,$category,$priority]); $pdo->commit(); $_SESSION['notice']='Incidente registrado correctamente.';
        } elseif(field('action')==='status') {
            $id=filter_var(field('id'),FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]); $status=field('status');
            if(!$id || !in_array($status,$statuses,true)) throw new InvalidArgumentException('Estado o identificador no válido.');
            $stmt=$pdo->prepare('UPDATE incidentes SET estado=? WHERE id=?'); $stmt->execute([$status,$id]); $_SESSION['notice']='Estado actualizado.';
        } else { throw new InvalidArgumentException('Acción no válida.'); }
        header('Location: /',true,303); exit;
    } catch(InvalidArgumentException $e) { $error=$e->getMessage(); http_response_code(400); }
      catch(Throwable $e) { if($pdo->inTransaction()) $pdo->rollBack(); error_log('IncidentTrack: write failed'); $error='No se pudo guardar el registro. Intenta nuevamente.'; http_response_code(500); }
}
if($pdo) {
    try {
        $counts=$pdo->query("SELECT COUNT(*) total, COALESCE(SUM(estado='Abierto'),0) open, COALESCE(SUM(estado='En revisión'),0) review, COALESCE(SUM(estado='Resuelto'),0) resolved FROM incidentes")->fetch();
        $rows=$pdo->query('SELECT i.id,i.titulo,i.descripcion,i.categoria,i.prioridad,i.estado,i.creado_en,u.nombre FROM incidentes i JOIN usuarios u ON u.id=i.usuario_id ORDER BY i.id DESC LIMIT 100')->fetchAll();
    } catch(Throwable $e) { error_log('IncidentTrack: read failed'); $error='No se pudieron consultar los registros.'; http_response_code(503); }
}
?>
<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>IncidentTrack | Registro de incidentes</title><link rel="stylesheet" href="style.css"></head><body>
<header><div class="shell bar"><div><strong class="brand">IncidentTrack<span> / 03</span></strong><div class="subtitle">Registro de incidentes informáticos</div></div><a href="#registro">Registrar incidente</a></div></header>
<main class="shell"><div class="intro"><div><h1>Control de incidentes</h1><p>Registra y consulta los incidentes del entorno de demostración.</p></div><span class="connection <?= $pdo?'ok':'bad' ?>"><?= $pdo?'BD conectada':'BD no disponible' ?></span></div>
<p class="demo">Laboratorio académico: utiliza únicamente nombres y datos ficticios. No ingreses contraseñas ni información personal.</p>
<?php if($error):?><p class="alert bad" role="alert"><?=h($error)?></p><?php endif;?>
<?php if($notice):?><p class="alert ok" role="status"><?=h($notice)?></p><?php endif;?>
<section class="metrics" aria-label="Resumen"><?php foreach(['total'=>'Total','open'=>'Abiertos','review'=>'En revisión','resolved'=>'Resueltos'] as $k=>$label):?><div><span><?=h($label)?></span><strong><?= $pdo ? h((string)$counts[$k]) : '—' ?></strong></div><?php endforeach;?></section>
<section class="panel" id="registro"><h2>Nuevo incidente</h2><form method="post"><input type="hidden" name="csrf" value="<?=h($_SESSION['csrf'])?>"><input type="hidden" name="action" value="create"><div class="fields"><label>Nombre ficticio de quien reporta<input name="reporter" maxlength="100" required value="<?=h(field('reporter'))?>"></label><label>Título del incidente<input name="title" maxlength="150" required value="<?=h(field('title'))?>"></label><label>Categoría<select name="category" required><?php foreach($categories as $v):?><option <?=field('category')===$v?'selected':''?>><?=h($v)?></option><?php endforeach;?></select></label><label>Prioridad<select name="priority" required><?php foreach($priorities as $v):?><option <?=field('priority')===$v?'selected':''?>><?=h($v)?></option><?php endforeach;?></select></label><label class="wide">Descripción<textarea name="description" maxlength="2000" rows="4" required><?=h(field('description'))?></textarea></label></div><button type="submit" <?=!$pdo?'disabled':''?>>Guardar incidente</button></form></section>
<section class="panel"><h2>Historial de incidentes</h2><p>Últimos 100 registros consultados directamente desde MariaDB.</p><?php if(!$rows):?><p class="empty">No hay incidentes para mostrar.</p><?php else:?><div class="table-wrap"><table><thead><tr><th>ID / Fecha</th><th>Incidente / Reportado por</th><th>Prioridad</th><th>Estado / Acción</th></tr></thead><tbody><?php foreach($rows as $r):?><tr><td>#<?=h($r['id'])?><small><?=h($r['creado_en'])?></small></td><td><strong><?=h($r['titulo'])?></strong><small><?=h($r['nombre'])?> · <?=h($r['categoria'])?></small><div class="description"><?=h($r['descripcion'])?></div></td><td><span class="priority"><?=h($r['prioridad'])?></span></td><td><form method="post" class="status-form"><input type="hidden" name="csrf" value="<?=h($_SESSION['csrf'])?>"><input type="hidden" name="action" value="status"><input type="hidden" name="id" value="<?=h($r['id'])?>"><select name="status" aria-label="Estado del incidente <?=h($r['id'])?>"><?php foreach($statuses as $v):?><option <?= $r['estado']===$v?'selected':'' ?>><?=h($v)?></option><?php endforeach;?></select><button>Actualizar</button></form></td></tr><?php endforeach;?></tbody></table></div><?php endif;?></section>
</main><footer class="shell">IncidentTrack · Proyecto académico 03 · Aplicación de demostración</footer></body></html>
