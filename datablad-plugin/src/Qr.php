<?php
namespace SB\Datablad;

/** QR code to the product page (composer require chillerlan/php-qrcode ^5). Without the library: null, and the sheet shows a placeholder. */
final class Qr
{
    public static function dataUri(string $url): ?string
    {
        if (!class_exists('\chillerlan\QRCode\QRCode')) return null;
        try {
            return (new \chillerlan\QRCode\QRCode())->render($url);   // v5 default: SVG as a data URI
        } catch (\Throwable $e) {
            return null;
        }
    }
}
