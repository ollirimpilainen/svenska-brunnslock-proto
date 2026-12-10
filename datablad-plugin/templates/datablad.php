<?php
/**
 * SB datablad markup. Variables come from Renderer::view(). Escape everything with $e().
 * Do not put colours, fonts or sizes here: they are tokens (tokens.json) used in datablad.css.
 *
 * @var array    $vm  view model
 * @var callable $e   escape
 */
?>
<div class="sheet<?= $vm['dense'] ? ' dense' : '' ?><?= $vm['compact'] ? ' compact' : '' ?>">
  <table><tr>
    <td><?php if ($vm['logo']): ?><img class="logo" src="<?= $e($vm['logo']) ?>" alt="<?= $e($vm['company']['name']) ?>"><?php else: ?><div class="wordmark"><?= $e($vm['wordmark']) ?></div><?php endif; ?></td>
    <td class="doctype"><div class="doctype-label">DATABLAD</div><?= $vm['sku'] !== '' ? 'Art.nr ' . $e($vm['sku']) : '&nbsp;' ?></td>
  </tr></table>
  <div class="rule">&nbsp;</div>

  <h1><?= $e($vm['name']) ?></h1>
  <div class="chips">
    <?php foreach ($vm['chips'] as $c): ?><?php if (!empty($c['img'])): ?><img class="chip-img" src="<?= $e($c['img'][0]) ?>" style="<?= $e($c['img'][1]) ?>" alt="<?= $e($c['text']) ?>"><?php else: ?><span class="chip<?= $c['quote'] ? ' chip-quote' : '' ?>"><?= $e($c['text']) ?></span><?php endif; ?>&nbsp; <?php endforeach; ?>
    <span><?= implode(' &nbsp;·&nbsp; ', array_map($e, $vm['chipline'])) ?></span>
  </div>
  <?php if ($vm['lead'] !== ''): ?><p class="lead"><?= $e($vm['lead']) ?></p><?php endif; ?>

  <?php $photo = $vm['image'] ? '<img class="photo-img" src="' . $e($vm['image']) . '"' . (!empty($vm['image_style']) ? ' style="' . $e($vm['image_style']) . '"' : '') . ' alt="' . $e($vm['image_alt']) . '">' : ''; ?>
  <?php $mc = $vm['compact'] ? 'mc-compact' : 'mc'; // the size class sits on the cell itself: mPDF does not follow .compact from the sheet down into a table ?>
  <div class="media">
    <?php if ($vm['sketch']): ?>
      <div class="media-l"><div class="box"><table><tr><td class="<?= $mc ?>"><?= $photo ?></td></tr></table></div><div class="cap">Produktbild</div></div>
      <div class="media-r"><div class="box box-white"><table><tr><td class="<?= $mc ?>"><img class="sketch-img" src="<?= $e($vm['sketch']) ?>"<?= !empty($vm['sketch_style']) ? ' style="' . $e($vm['sketch_style']) . '"' : '' ?> alt="Måttskiss"></td></tr></table></div><div class="cap">Måttskiss, schematisk. Mått i mm.</div></div>
      <div class="clear">&nbsp;</div>
    <?php else: ?>
      <div class="box"><table><tr><td class="<?= $mc ?>"><?= $photo ?></td></tr></table></div><div class="cap">Produktbild</div>
    <?php endif; ?>
  </div>

  <?php if ($vm['facts']): ?>
  <table class="facts"><tr>
    <?php foreach ($vm['facts'] as $i => $f): ?><td class="<?= $i === 0 ? 'first' : '' ?>"><div class="fact-k"><?= $e($f[0]) ?></div><div class="fact-v"><?= $e($f[1]) ?></div></td><?php endforeach; ?>
  </tr></table>
  <?php endif; ?>

  <h2>Teknisk data</h2>
  <table class="cols"><tr>
    <?php foreach (['l' => $vm['left'], 'r' => $vm['right']] as $side => $groups): ?>
      <td class="col col-<?= $side ?>">
        <?php if ($groups): ?><table class="spec<?= $vm['dense'] ? ' spec-dense' : '' ?>">
        <?php foreach ($groups as $g): ?>
          <tr><td colspan="2" class="grp"><?= $e($g[0]) ?></td></tr>
          <?php foreach ($g[1] as $r): ?><tr><td class="k"><?= $e($r[0]) ?></td><td class="v"><?= $e($r[1]) ?></td></tr><?php endforeach; ?>
        <?php endforeach; ?>
        </table><?php endif; ?>
      </td>
    <?php endforeach; ?>
  </tr></table>
</div>

<div class="more"><table><tr>
  <td class="more-txt">
    <span class="more-title">Aktuell information, pris och dokument</span><br>
    <span class="url"><?= $e($vm['url_label']) ?></span>
    <?php if ($vm['docs']): ?><br>Även på produktsidan: <?= $e(implode(', ', $vm['docs'])) ?>.<?php endif; ?>
    <div class="gap">&nbsp;</div><div class="legal"><?= $e($vm['company']['legal']) ?></div>
  </td>
  <td class="qr"><?php if ($vm['qr']): ?><img class="qr-img" src="<?= $e($vm['qr']) ?>" alt="QR-kod till produktsidan"><?php else: ?><table class="qr-ph"><tr><td style="vertical-align:middle;text-align:center">QR-kod till<br>produktsidan</td></tr></table><?php endif; ?></td>
</tr></table></div>

<div class="foot"><table><tr>
  <td class="foot-l"><span class="foot-name"><?= $e($vm['company']['name']) ?></span> &nbsp;·&nbsp; <?= $e($vm['company']['address']) ?> &nbsp;·&nbsp; <?= $e($vm['company']['phone']) ?> &nbsp;·&nbsp; <?= $e($vm['company']['web']) ?></td>
  <td class="foot-r">Utgåva <?= (int) $vm['edition'] ?> &nbsp;·&nbsp; <?= $e($vm['date']) ?> &nbsp;·&nbsp; Sida 1 av 1</td>
</tr></table></div>
