import { CONFIG, SCENES } from './config.mjs';
import { REFUND_COPY } from './rules.mjs';
import { $, esc, yuan, option, options, boundary, mallDisclaimer } from './ui.mjs';
import { renderHeroMarkup, mountHero, updateHeroPrice } from './hero.mjs';
import { renderLookbookMarkup, mountLookbook, getStylistVisual, countStylistsForScene } from './looks.mjs';

function card(person, index, config) {
  const visual = getStylistVisual(person, index);
  const ratingMarkup = person.rating === null
    ? '<span class="stylist-rating is-new">新入驻</span>'
    : '<span class="stylist-rating">★ ' + esc(person.rating) + ' · 示例评分</span>';
  return [
    '<article class="stylist-card">',
    '<figure class="look-plate">',
    '<img src="' + esc(visual.src) + '" width="' + visual.width + '" height="' + visual.height + '" alt="' + esc(visual.alt) + '" loading="lazy" decoding="async">',
    '<span class="look-plate-monogram" aria-hidden="true">' + esc(visual.initial) + '</span>',
    '<figcaption class="look-plate-caption">' + esc(visual.caption) + '</figcaption>',
    '</figure>',
    '<div class="stylist-card-body">',
    '<div class="stylist-card-top"><h3>' + esc(person.name) + '</h3>' + ratingMarkup + '</div>',
    '<p class="stylist-area">广州 · ' + esc(person.area) + '</p>',
    '<div class="pills"><span class="tag">' + esc(person.styles) + '</span><span class="tag">' + esc(person.languages) + '</span></div>',
    '<p class="stylist-bio">' + esc(person.bio) + '</p>',
    '<p class="stylist-meta">擅长：' + esc(person.scene) + '<br>商品预算参考：' + esc(person.budget) + '</p>',
    '<p class="stylist-verify">实名状态：演示，未核验 · 学生认证：未核验</p>',
    '<div class="stylist-foot">',
    '<div class="price">' + yuan(config.hourlyCents) + '<small> / 小时</small></div>',
    '<a class="button stylist-link" href="#detail/' + esc(person.id) + '">了解并预约 →</a>',
    '</div>',
    '</div></article>',
  ].join('');
}

export function home(ctx) {
  $('#main').innerHTML = [
    renderHeroMarkup(ctx.state.config),
    '<div class="home-interior">',
    renderLookbookMarkup(ctx.state.stylists, 'commute'),
    '<section id="discover" class="discover-section" aria-label="寻找搭配师">',
    '<p class="section-eyebrow">搭配师名录 · 广州开放商圈</p>',
    '<form id="filters" class="filters">',
    '<label>搜索<input name="query" placeholder="试试：通勤、休闲、小禾"></label>',
    '<label>广州商圈<select name="area">' + option('', '全部商圈') + options(CONFIG.areas) + '</select></label>',
    '<label>穿搭场景<select name="scene">' + option('', '全部场景') + SCENES.map(scene => option(scene.id, scene.label)).join('') + '</select></label>',
    '<label>风格<select name="style">' + option('', '全部风格') + options(['简约通勤', '休闲运动', '复古层次']) + '</select></label>',
    '<label>语言<select name="language">' + option('', '不限语言') + options(['粤语', '普通话']) + '</select></label>',
    '<label>服务费 / 小时<select name="budget">' + option('', '不限') + option('20000', '200 元以内') + option('30000', '300 元以内') + '</select></label>',
    '<label>可约时间<select name="time">' + option('', '不限时段') + option('10', '10:00 开始') + option('14', '14:00 开始') + option('19', '19:00 开始') + '</select></label>',
    '</form>',
    '<div id="active-scene-bar" class="active-scene-bar" aria-live="polite"></div>',
    '<div class="section-head"><h2>了解不同风格的搭配师</h2><small id="count"></small></div>',
    '<div id="results" class="grid"></div>',
    '<p class="subtle">目前仅开放广州，所有人物与评价均为虚构示例；卡片配图仅作风格示意，非搭配师本人照片。</p>',
    '</section>',
    '<section class="trust">',
    '<div class="trust-item"><b>01 / 了解服务内容</b><p>' + boundary + '。</p></div>',
    '<div class="trust-item"><b>02 / 公共区域见面</b><p>双方须年满 18 岁。' + mallDisclaimer + '</p></div>',
    '<div class="trust-item"><b>03 / 取消与投诉</b><p>' + REFUND_COPY + '。签到后只能通过投诉处理。</p></div>',
    '</section>',
    '<section class="recruit"><div><h2>想把搭配经验用于兼职？</h2>',
    '<p data-recruit-copy>演示默认到手 ' + yuan(ctx.state.config.stylistCents) + '/小时，不保证单量。实际每单以预约时的分成快照为准。</p></div>',
    '<button id="join" class="quiet">了解演示入驻申请</button></section>',
    '</div>',
  ].join('');

  let currentCtx = ctx;
  const matchStylists = filters => currentCtx.state.stylists.filter(person => person.status === 'approved'
    && (!filters.query || (person.name + person.styles + person.bio).includes(filters.query))
    && (!filters.area || person.area === filters.area)
    && (!filters.scene || person.sceneIds.includes(filters.scene))
    && (!filters.style || person.styles === filters.style)
    && (!filters.language || person.languages.includes(filters.language))
    && (!filters.budget || currentCtx.state.config.hourlyCents <= Number(filters.budget))
    && (!filters.time || (person.available[0] <= Number(filters.time) && person.available[1] > Number(filters.time))));

  const renderSceneBar = sceneId => {
    const bar = $('#active-scene-bar');
    if (!bar) return;
    const scene = SCENES.find(entry => entry.id === sceneId);
    if (!scene) {
      bar.innerHTML = '';
      return;
    }
    bar.innerHTML = '<span>当前按「<strong>' + esc(scene.label) + '</strong>」场景筛选搭配师</span>'
      + '<button type="button" class="active-scene-clear" id="clear-scene-filter">查看全部搭配师</button>';
    $('#clear-scene-filter').onclick = () => {
      $('#filters').elements.scene.value = '';
      filter();
    };
  };

  const filter = () => {
    const form = $('#filters');
    if (!form) return;
    const filters = Object.fromEntries(new FormData(form));
    const found = matchStylists(filters);
    renderSceneBar(filters.scene);
    $('#count').textContent = found.length + ' 位可了解';
    $('#results').innerHTML = found.length
      ? found.map((person, index) => card(person, index, currentCtx.state.config)).join('')
      : '<p class="empty">暂无符合条件的搭配师，试试调整筛选。</p>';
  };

  const destroyHero = mountHero($('#hero-stage'));
  const lookbook = mountLookbook($('#lookbook'), {
    stylists: currentCtx.state.stylists,
    onSelectScene(scene) {
      const form = $('#filters');
      form.elements.scene.value = scene.id;
      const filters = Object.fromEntries(new FormData(form));
      if (matchStylists(filters).length === 0) {
        form.reset();
        form.elements.scene.value = scene.id;
      }
      filter();
      const target = $('#discover');
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      target?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    },
  });

  ctx.onCleanup?.(() => {
    destroyHero();
    lookbook.destroy();
  });

  // 原地刷新价格、招募分成、场景匹配人数与搭配师列表，不销毁丝绸 WebGL 上下文，不改动滚动与已选 Tab。
  ctx.onRefresh?.(nextCtx => {
    currentCtx = nextCtx;
    updateHeroPrice($('#hero-stage'), currentCtx.state.config);
    const recruitCopy = document.querySelector('[data-recruit-copy]');
    if (recruitCopy) {
      recruitCopy.textContent = '演示默认到手 ' + yuan(currentCtx.state.config.stylistCents) + '/小时，不保证单量。实际每单以预约时的分成快照为准。';
    }
    const filterBtn = document.querySelector('#lookbook [data-filter-scene]');
    if (filterBtn) {
      const sceneId = filterBtn.dataset.filterScene;
      const scene = SCENES.find(entry => entry.id === sceneId);
      if (scene) {
        const count = countStylistsForScene(currentCtx.state.stylists, sceneId);
        filterBtn.innerHTML = '筛选擅长「' + esc(scene.label) + '」的 ' + count + ' 位搭配师 <span aria-hidden="true">→</span>';
      }
    }
    filter();
  });

  $('#filters').oninput = filter;
  $('#filters').onsubmit = event => event.preventDefault();
  $('#join').onclick = () => currentCtx.setRole('stylist', 'apply');
  filter();
}
