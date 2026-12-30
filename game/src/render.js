// All canvas drawing: ice sheet, house, stones, aim line, sweep trail, scoreboard
// and the title / end / game-over overlays.
import {
  BACK_X, CURL_K, FRICTION, HACK_X, HOG_X, MAX_SPEED, MIN_SPEED, RINGS, SHEET,
  STEP, STOP_SPEED, STONE_R, TEAM_COLOR, TEAM_NAME, TEE_X, TEE_Y, VIEW, clamp,
} from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_END = 'end';
export const SCREEN_OVER = 'over';

const PANEL_X = 960;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  // Fixed pebble speckle on the ice, same every visit.
  const pebbleRandom = createRandom(20261230);
  const pebbles = [];
  for (let i = 0; i < 500; i += 1) {
    pebbles.push({
      x: SHEET.left + pebbleRandom() * (SHEET.right - SHEET.left),
      y: SHEET.top + pebbleRandom() * (SHEET.bottom - SHEET.top),
      r: 0.6 + pebbleRandom() * 1.1,
      a: 0.05 + pebbleRandom() * 0.08,
    });
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawIce() {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, '#0e2f4d');
    g.addColorStop(1, '#0a2237');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Sheet.
    const ice = ctx.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
    ice.addColorStop(0, '#e8f3fa');
    ice.addColorStop(0.5, '#d6e9f5');
    ice.addColorStop(1, '#c4dcef');
    ctx.fillStyle = ice;
    ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
    ctx.save();
    ctx.beginPath();
    ctx.rect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    for (const p of pebbles) {
      ctx.globalAlpha = p.a;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#1d4e79';
    ctx.lineWidth = 3;
    ctx.strokeRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
    // Centre line, hog line, tee line, back line.
    ctx.strokeStyle = '#7fb2d9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(HOG_X, SHEET.top);
    ctx.lineTo(BACK_X, SHEET.top);
    ctx.moveTo(HOG_X, SHEET.bottom);
    ctx.lineTo(BACK_X, SHEET.bottom);
    ctx.stroke();
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(HOG_X, SHEET.top);
    ctx.lineTo(HOG_X, SHEET.bottom);
    ctx.stroke();
    ctx.strokeStyle = '#2f6fb2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(TEE_X, SHEET.top);
    ctx.lineTo(TEE_X, SHEET.bottom);
    ctx.moveTo(BACK_X, SHEET.top);
    ctx.lineTo(BACK_X, SHEET.bottom);
    ctx.stroke();
    // Hack: two footholds at the throwing end.
    ctx.fillStyle = '#1d4e79';
    ctx.fillRect(HACK_X - 16, TEE_Y - 26, 10, 18);
    ctx.fillRect(HACK_X - 16, TEE_Y + 8, 10, 18);
  }

  function drawHouse() {
    for (const ring of RINGS) {
      ctx.fillStyle = ring.color;
      ctx.globalAlpha = ring.r === 140 ? 0.85 : 0.9;
      ctx.beginPath();
      ctx.arc(TEE_X, TEE_Y, ring.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#2f6fb2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(TEE_X, TEE_Y, RINGS[0].r, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawStone(x, y, team) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(10, 30, 50, 0.25)';
    ctx.beginPath();
    ctx.ellipse(2, 4, STONE_R, STONE_R * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(-5, -6, 2, 0, 0, STONE_R);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.7, '#cfd8de');
    body.addColorStop(1, '#8fa0ab');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, STONE_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5d6d7a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = TEAM_COLOR[team];
    ctx.beginPath();
    ctx.arc(0, 0, STONE_R - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, STONE_R - 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c3e50';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTrail(trail) {
    for (const mark of trail) {
      ctx.globalAlpha = Math.max(0, 0.55 * (1 - mark.age / 1.2));
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mark.x - 10, mark.y - 4);
      ctx.lineTo(mark.x + 10, mark.y + 4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Aim preview: step the same friction + curl physics as the world, without
  // collisions, and draw the path the stone will actually take.
  function drawAim(ui) {
    if (!ui.charging && ui.power <= 0) return;
    const speed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * clamp(ui.power, 0, 1);
    let x = HACK_X + 6;
    let y = TEE_Y;
    let vx = Math.cos(ui.aimAngle) * speed;
    let vy = Math.sin(ui.aimAngle) * speed;
    const pts = [[x, y]];
    for (let i = 0; i < 600; i += 1) {
      const sp = Math.hypot(vx, vy);
      if (sp <= STOP_SPEED) break;
      const dir = Math.atan2(vy, vx);
      const nextSpeed = Math.max(0, sp - FRICTION * STEP);
      const keep = sp > 0 ? nextSpeed / sp : 0;
      vx *= keep;
      vy *= keep;
      if (ui.spin !== 0 && nextSpeed > 0) {
        const curlFactor = 1.15 - nextSpeed / MAX_SPEED;
        const push = ui.spin * CURL_K * curlFactor * STEP;
        vx += -Math.sin(dir) * push;
        vy += Math.cos(dir) * push;
      }
      x += vx * STEP;
      y += vy * STEP;
      if (x > BACK_X || y < SHEET.top || y > SHEET.bottom) {
        pts.push([x, y]);
        break;
      }
      if (i % 4 === 0) pts.push([x, y]);
    }
    pts.push([x, y]);
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = '#0e2f4d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Arrowhead at the predicted stop.
    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2] || pts[0];
    const head = Math.atan2(last[1] - prev[1], last[0] - prev[0]);
    ctx.fillStyle = '#0e2f4d';
    ctx.beginPath();
    ctx.moveTo(last[0], last[1]);
    ctx.lineTo(last[0] - 14 * Math.cos(head - 0.45), last[1] - 14 * Math.sin(head - 0.45));
    ctx.lineTo(last[0] - 14 * Math.cos(head + 0.45), last[1] - 14 * Math.sin(head + 0.45));
    ctx.closePath();
    ctx.fill();
    // Curl hint: a curved arrow above the stone.
    if (ui.spin !== 0) {
      ctx.strokeStyle = '#c0392b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(HACK_X, TEE_Y - 34, 16, ui.spin === 1 ? Math.PI * 0.9 : Math.PI * 1.1, ui.spin === 1 ? Math.PI * 1.9 : Math.PI * 0.1, ui.spin === 1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPanel(state, ui) {
    ctx.fillStyle = '#10283e';
    ctx.fillRect(PANEL_X, 0, VIEW.width - PANEL_X, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('冰壶 CURLING', PANEL_X + 20, 48);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#9fc3dd';
    ctx.fillText(`第 ${state.end} 局 / ${state.extraEnd ? '7 (加赛)' : '6'}`, PANEL_X + 20, 78);
    // Score boxes.
    const box = (y, team) => {
      ctx.fillStyle = TEAM_COLOR[team];
      roundRect(PANEL_X + 20, y, 280, 64, 10);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(TEAM_NAME[team], PANEL_X + 36, y + 28);
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(state.scores[team]), PANEL_X + 284, y + 44);
      ctx.textAlign = 'left';
      if (state.hammer === team) {
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.fillStyle = '#ffe27a';
        ctx.fillText('🔨 后手', PANEL_X + 36, y + 52);
      }
    };
    box(100, 'red');
    box(176, 'yellow');
    // Stones left this end.
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px system-ui, sans-serif';
    const thrown = state.throwIndex;
    const hammerThrown = Math.floor(thrown / 2);
    const otherThrown = Math.ceil(thrown / 2);
    const redThrown = state.hammer === 'red' ? hammerThrown : otherThrown;
    const yellowThrown = thrown - redThrown;
    ctx.fillText(`剩余石子  红 ${8 - redThrown} · 黄 ${8 - yellowThrown}`, PANEL_X + 20, 272);
    // Turn banner.
    ctx.fillStyle = state.turn === 'red' ? '#ffd9d4' : '#ffedb8';
    roundRect(PANEL_X + 20, 292, 280, 40, 8);
    ctx.fill();
    ctx.fillStyle = '#10283e';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(state.turn === 'red' ? '轮到你投石' : '电脑投石中…', PANEL_X + 34, 318);
    // Power meter.
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('力量', PANEL_X + 20, 366);
    ctx.fillStyle = '#243c55';
    roundRect(PANEL_X + 20, 376, 280, 18, 9);
    ctx.fill();
    const pw = clamp(ui.power, 0, 1) * 280;
    const pg = ctx.createLinearGradient(PANEL_X + 20, 0, PANEL_X + 300, 0);
    pg.addColorStop(0, '#58c472');
    pg.addColorStop(0.6, '#f2b705');
    pg.addColorStop(1, '#d23c2e');
    ctx.fillStyle = pg;
    if (pw > 2) {
      roundRect(PANEL_X + 20, 376, pw, 18, 9);
      ctx.fill();
    }
    ctx.fillStyle = '#9fc3dd';
    ctx.font = '15px system-ui, sans-serif';
    const spinText = ui.spin === 0 ? '直球' : ui.spin === 1 ? '右旋 ↷' : '左旋 ↶';
    ctx.fillText(`旋转：${spinText}（Q / E 切换）`, PANEL_X + 20, 424);
    // Message.
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px system-ui, sans-serif';
    wrapText(state.message, PANEL_X + 20, 460, 280, 22);
    // Hints.
    ctx.fillStyle = '#9fc3dd';
    ctx.font = '14px system-ui, sans-serif';
    const hints = [
      '鼠标：移动瞄准，按住蓄力，松手投石',
      '滑行时按住鼠标 / S 键擦冰，石头更远更直',
      '键盘：← → 瞄准，↑ ↓ 力量，空格投石',
      'P 暂停 · F 快进 · R 重开',
    ];
    hints.forEach((line, i) => ctx.fillText(line, PANEL_X + 20, 640 + i * 22));
    if (ui.best > 0) {
      ctx.fillStyle = '#ffe27a';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`单局最高得分：${ui.best}`, PANEL_X + 20, 740);
    }
  }

  function wrapText(text, x, y, maxWidth, lineHeight) {
    const chars = [...text];
    let line = '';
    let cy = y;
    for (const ch of chars) {
      if (ctx.measureText(line + ch).width > maxWidth) {
        ctx.fillText(line, x, cy);
        line = ch;
        cy += lineHeight;
      } else {
        line += ch;
      }
    }
    if (line) ctx.fillText(line, x, cy);
  }

  function overlay(title, lines, foot) {
    ctx.fillStyle = 'rgba(6, 20, 34, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(title, VIEW.width / 2, 250);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#d6e9f5';
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 320 + i * 36));
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffe27a';
    ctx.fillText(foot, VIEW.width / 2, 320 + lines.length * 36 + 40);
    ctx.textAlign = 'left';
  }

  function draw(state, screen, ui) {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawIce();
    drawHouse();
    drawTrail(state.sweepTrail);
    for (const stone of state.stones) {
      if (stone.active) drawStone(stone.x, stone.y, stone.team);
    }
    if (screen === SCREEN_PLAY && state.phase === 'aim') {
      drawStone(HACK_X, TEE_Y, state.turn);
      drawAim(ui);
    }
    drawPanel(state, ui);
    if (screen === SCREEN_TITLE) {
      overlay('冰壶 CURLING', [
        '6 局比赛，每局每队 8 个壶',
        '瞄准、蓄力、投石；滑行时擦冰让壶走得更远、更直',
        '壶要越过红线才算有效；结束时离圆心最近的队得分',
        '电脑执黄，你执红，第一局你后手',
      ], '点击或按空格开始');
    } else if (screen === SCREEN_PAUSED) {
      overlay('已暂停', ['按 P 或点击继续'], '');
    } else if (screen === SCREEN_END) {
      const s = state.lastScored;
      const line = s && s.team
        ? `${s.team === 'red' ? '你' : '电脑'}得 ${s.points} 分 · 比分 ${state.scores.red} : ${state.scores.yellow}`
        : `无人得分 · 比分 ${state.scores.red} : ${state.scores.yellow}`;
      const next = state.gameDone ? '比赛结束' : state.needsExtra ? '平局！加赛一局' : `第 ${state.end + 1} 局`;
      overlay(`第 ${state.end} 局结束`, [line, next], '点击或按空格继续');
    } else if (screen === SCREEN_OVER) {
      const win = state.scores.red > state.scores.yellow;
      const draw = state.scores.red === state.scores.yellow;
      overlay(
        draw ? '平局！' : win ? '你赢了！🏆' : '电脑赢了',
        [`最终比分  红 ${state.scores.red} : ${state.scores.yellow} 黄`, draw ? '加赛后仍打平，握手言和' : win ? '冰壶冠军就是你' : '再来一局，赢回来'],
        '按 R 再来一局',
      );
    }
  }

  return { draw };
}
