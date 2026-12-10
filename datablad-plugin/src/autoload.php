<?php
// Plugin classes without Composer. Composer's vendor/autoload.php (mPDF, QR) is loaded separately if present.
spl_autoload_register(function ($class) {
    if (strpos($class, 'SB\\Datablad\\') !== 0) return;
    $file = __DIR__ . '/' . substr($class, strlen('SB\\Datablad\\')) . '.php';
    if (is_file($file)) require $file;
});
