import { placements } from './placements.js';
import Phaser from 'phaser';
import { nodes, edges, markers } from './data/game.js';
import { editions } from './data/editions.js';
const images = import.meta.glob('../assets/scenes/*.{png,svg}', {
  query: '?url',
  import: 'default',
  eager: true,
});
export function sceneImage(id) {
  return images[`../assets/scenes/${id}.png`] || images[`../assets/scenes/${id}.svg`];
}
export class ArchiveScene extends Phaser.Scene {
  constructor(onReady, onMarker, onTravel) {
    super('Archive');
    this.onReady = onReady;
    this.onMarker = onMarker;
    this.onTravel = onTravel;
    this.view = null;
  }
  preload() {
    for (const n of nodes) {
      const png = images[`../assets/scenes/${n.id}.png`];
      if (png) this.load.image(n.id, png);
      else
        this.load.svg(n.id, images[`../assets/scenes/${n.id}.svg`], { width: 1280, height: 720 });
    }
  }
  create() {
    this.layer = this.add.container();
    this.onReady(this);
  }
  show(state, mode = 'explore', options) {
    if (!this.layer) return;
    this.layer.removeAll(true);
    if (mode === 'map') {
      this.drawMap(state, options);
      return;
    }
    this.layer.add(this.add.image(640, 360, state.node).setDisplaySize(1280, 720));
    const list = markers.filter((m) => m.node === state.node);
    list.forEach((m, i) => {
      const [x, y, angle] =
        state.edition === 4
          ? placements[m.node][i]
          : [1280 * (0.3 + i * 0.23), 561 + (i % 2) * 15, -0.08];
      const g = this.add.graphics({ x, y });
      g.lineStyle(9, 0x111111, 0.65);
      this.outline(g, m.part);
      g.lineStyle(3, 0xffffff, 0.94);
      this.outline(g, m.part);
      g.setRotation(angle).setScale(0.95, 0.65);
      this.layer.add(g);
      const seen = state.seenMarkers.includes(m.id),
        complete = state.confirmed.includes(m.caseId);
      const offset = list.length === 1 ? 154 : 0;
      if (offset) {
        const leader = this.add.graphics();
        leader.lineStyle(2, 0x171717);
        leader.lineBetween(x + 56, y + 21, x + 86, y + 61);
        leader.lineBetween(x + 86, y + 61, x + 143, y + 61);
        this.layer.add(leader);
      }
      const label = this.add
        .text(x + offset, y + 61, complete ? '確定済' : seen ? '発見を再現' : '人型を調べる', {
          fontFamily: 'Noto Sans JP, sans-serif',
          fontSize: '19px',
          color: '#fff',
          backgroundColor: '#111111',
          padding: { x: 9, y: 4 },
        })
        .setOrigin(0.5);
      const zone = this.add
        .zone(x + offset / 2, y + 19, 201 + offset, 165)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.onMarker(m.id));
      zone
        .on('pointerover', () => label.setStyle({ color: '#111', backgroundColor: '#eee' }))
        .on('pointerout', () => label.setStyle({ color: '#fff', backgroundColor: '#111' }));
      this.layer.add([label, zone]);
    });
  }
  outline(g, part) {
    if (part !== 'lower') {
      g.strokeEllipse(-64, -2, 30, 25);
      g.beginPath();
      g.moveTo(-47, -9);
      g.lineTo(-30, -26);
      g.lineTo(5, -24);
      g.lineTo(30, -48);
      g.lineTo(39, -43);
      g.lineTo(12, -7);
      g.lineTo(-8, 0);
      g.moveTo(-44, 10);
      g.lineTo(-20, 30);
      g.lineTo(15, 35);
      g.lineTo(17, 26);
      g.lineTo(-10, 18);
      g.lineTo(-10, 6);
      g.strokePath();
    }
    if (part !== 'upper') {
      g.beginPath();
      g.moveTo(-8, 0);
      g.lineTo(25, -13);
      g.lineTo(70, -1);
      g.lineTo(108, -17);
      g.lineTo(116, -9);
      g.lineTo(74, 12);
      g.lineTo(32, 4);
      g.lineTo(55, 29);
      g.lineTo(99, 44);
      g.lineTo(96, 54);
      g.lineTo(48, 41);
      g.lineTo(5, 19);
      g.lineTo(-10, 6);
      g.strokePath();
    }
  }
  drawMap(state, { allRoutes, visible, filtered }) {
    const g = this.add.graphics();
    this.layer.add(g);
    g.fillStyle(0x171a1b);
    g.fillRect(0, 0, 1280, 720);
    g.lineStyle(1, 0x282b2c);
    for (let x = 0; x < 1280; x += 25) g.lineBetween(x, 0, x, 720);
    for (let y = 0; y < 720; y += 25) g.lineBetween(0, y, 1280, y);

    // Keep every place in the same slot, even when most are still locked.
    const lookup = new Map(
      editions[state.edition].data.nodes.map((n) => [
        n.id,
        { ...n, x: 80 + (n.x - 80) * 1.12, y: 74 + (n.y - 100) * 1.2 },
      ]),
    );
    const matches = new Set(visible.map((n) => n.id));
    const here = lookup.get(state.node);
    for (const [a, b] of edges) {
      const adjacent = a === state.node || b === state.node;
      if (!allRoutes && !adjacent) continue;
      if (!state.unlocked.includes(a) || !state.unlocked.includes(b)) continue;
      if (filtered && ![a, b].every((id) => id === state.node || matches.has(id))) continue;
      const from = lookup.get(a),
        to = lookup.get(b);
      g.lineStyle(adjacent ? 4 : 2, adjacent ? 0xf5f4f0 : 0x969c9d);
      g.lineBetween(from.x, from.y, to.x, to.y);
    }
    for (const n of lookup.values()) {
      const current = n.id === state.node;
      const available = matches.has(n.id);
      const adjacent = available && here.exits.includes(n.id);
      const unvisited = available && !state.visited.includes(n.id);
      const stroke = adjacent || current ? 0xf5f4f0 : available ? 0x71787a : 0x353939;
      const box = this.add.rectangle(
        n.x,
        n.y,
        140,
        60,
        current ? 0xf5f4f0 : available ? 0x242728 : 0x191c1d,
      );
      const restore = () => box.setStrokeStyle(current || adjacent ? 3 : 1, stroke);
      restore();
      this.layer.add(box);
      if (current) {
        g.lineStyle(1, 0xf5f4f0);
        g.strokeRect(n.x - 76, n.y - 36, 152, 72);
      }
      if (!available && !current) continue;
      if (unvisited) {
        const corner = this.add
          .triangle(n.x - 70, n.y - 30, 0, 0, 16, 0, 0, 16, 0xf5f4f0)
          .setOrigin(0);
        this.layer.add(corner);
      }
      const text = this.add
        .text(n.x, n.y, n.name, {
          fontFamily: 'Noto Sans JP, sans-serif',
          fontSize: Math.min(21, Math.floor(131 / n.name.length)) + 'px',
          color: current ? '#111' : adjacent || unvisited ? '#fff' : '#c2c6c6',
        })
        .setOrigin(0.5);
      this.layer.add(text);
      if (available)
        box
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', () => this.onTravel(n.id))
          .on('pointerover', () => box.setStrokeStyle(4, 0xffffff))
          .on('pointerout', restore);
    }
  }
}
