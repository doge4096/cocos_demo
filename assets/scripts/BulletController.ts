// 子弹控制器
// 处理子弹移动、出界销毁、绘制
// 支持玩家子弹（向上）和敌机子弹（向下），以及动态尺寸

import { _decorator, Component, Graphics, Color } from 'cc';
import { GAME_CONFIG } from './Config';
import { GameManager } from './GameManager';
const { ccclass } = _decorator;

@ccclass('BulletController')
export class BulletController extends Component {
  // 子弹速度
  speed: number = GAME_CONFIG.BULLET_SPEED_BASE;

  // 方向：1=向上（玩家），-1=向下（敌机）
  direction: number = 1;

  // 子弹颜色
  color: string = GAME_CONFIG.BULLET_COLOR;

  // 子弹尺寸（可由道具修改）
  bulletWidth: number = GAME_CONFIG.BULLET_SIZE.width;
  bulletHeight: number = GAME_CONFIG.BULLET_SIZE.height;

  private _initialized: boolean = false;

  onLoad() {
    // 不在此处绘制，等待 init() 调用
  }

  // 初始化子弹参数并绘制
  init(opts: {
    speed?: number;
    direction?: number;
    color?: string;
    width?: number;
    height?: number;
  }): void {
    if (opts.speed !== undefined) this.speed = opts.speed;
    if (opts.direction !== undefined) this.direction = opts.direction;
    if (opts.color !== undefined) this.color = opts.color;
    if (opts.width !== undefined) this.bulletWidth = opts.width;
    if (opts.height !== undefined) this.bulletHeight = opts.height;

    this._drawBullet();
    this._initialized = true;
  }

  update(deltaTime: number) {
    if (!this._initialized) return;
    // 暂停时跳过游戏逻辑
    if (GameManager.instance?.isPaused) return;

    // 按方向和速度移动
    const pos = this.node.position;
    pos.y += this.direction * this.speed * deltaTime;
    this.node.setPosition(pos);

    // 超出屏幕则销毁
    if (Math.abs(pos.y) > GAME_CONFIG.DESIGN_HEIGHT / 2 + this.bulletHeight) {
      this.node.destroy();
    }
  }

  // 绘制子弹（矩形 + 辉光效果）
  private _drawBullet(): void {
    // 清理旧绘制
    const oldGraphics = this.node.getComponent(Graphics);
    if (oldGraphics) {
      oldGraphics.clear();
    }

    const graphics = oldGraphics || this.node.addComponent(Graphics);
    const w = this.bulletWidth / 2;
    const h = this.bulletHeight / 2;

    const r = parseInt(this.color.slice(1, 3), 16);
    const g = parseInt(this.color.slice(3, 5), 16);
    const b = parseInt(this.color.slice(5, 7), 16);

    // 主体
    graphics.fillColor = new Color(r, g, b, 255);
    graphics.rect(-w, -h, w * 2, h * 2);
    graphics.fill();

    // 辉光（半透明外层）
    graphics.fillColor = new Color(r, g, b, 100);
    graphics.rect(-w - 1, -h - 1, (w + 1) * 2, (h + 1) * 2);
    graphics.fill();
  }

  // 获取子弹包围盒（用于碰撞检测）
  getBoundingBox(): { x: number; y: number; w: number; h: number } {
    const pos = this.node.position;
    return {
      x: pos.x,
      y: pos.y,
      w: this.bulletWidth,
      h: this.bulletHeight,
    };
  }
}
