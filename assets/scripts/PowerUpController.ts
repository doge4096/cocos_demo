// 道具控制器
// 处理道具下落、存活时间、视觉效果、碰撞检测

import { _decorator, Component, Graphics, Color, Sprite, SpriteFrame, ImageAsset, Texture2D, resources } from 'cc';
import { GAME_CONFIG } from './Config';
import { GameManager } from './GameManager';
const { ccclass } = _decorator;

// 道具类型
export enum PowerUpType {
  BLUE = 'blue',    // 蓝色道具：增加子弹排数
  RED = 'red',      // 红色道具：增大子弹 + 增加威力（仅 Boss 掉落）
  HEART = 'heart',  // 爱心道具：回复 1 点血量
}

@ccclass('PowerUpController')
export class PowerUpController extends Component {
  // 道具类型（由 GameManager 设置）
  powerUpType: PowerUpType = PowerUpType.BLUE;

  // 下落速度
  fallSpeed: number = GAME_CONFIG.POWERUP_FALL_SPEED;

  // 存活计时
  private _lifeTimer: number = 0;

  // 是否已初始化
  private _initialized: boolean = false;

  onLoad() {
    // 不绘制，等待 init()
  }

  // 初始化道具
  init(type: PowerUpType): void {
    this.powerUpType = type;
    // 速度适配屏幕高度
    this.fallSpeed = GAME_CONFIG.POWERUP_FALL_SPEED * (GameManager.instance?.speedScale ?? 1);
    this._drawPowerUp();
    this._initialized = true;
  }

  update(deltaTime: number) {
    if (!this._initialized) return;
    // 暂停时跳过游戏逻辑
    if (GameManager.instance?.isPaused) return;

    // 缓慢下落
    const pos = this.node.position;
    pos.y -= this.fallSpeed * deltaTime;
    this.node.setPosition(pos);

    // 超出屏幕底部则销毁
    const halfH = GameManager.instance?.screenHalfH ?? GAME_CONFIG.DESIGN_HEIGHT / 2;
    if (pos.y < -halfH - GAME_CONFIG.POWERUP_SIZE.height) {
      this.node.destroy();
      return;
    }

    // 存活时间计时
    this._lifeTimer += deltaTime;
    if (this._lifeTimer >= GAME_CONFIG.POWERUP_LIFETIME) {
      // 最后 2 秒闪烁
      if (this._lifeTimer >= GAME_CONFIG.POWERUP_LIFETIME) {
        this.node.destroy();
      }
    }
  }

  // 绘制道具图形 —— Sprite 优先，Graphics 兜底
  private _drawPowerUp(): void {
    // 先用 Graphics 绘制（立即可见）
    const graphics = this.node.addComponent(Graphics);
    const s = GAME_CONFIG.POWERUP_SIZE.width / 2;
    if (this.powerUpType === PowerUpType.BLUE) {
      this._drawBluePowerUp(graphics, s);
    } else if (this.powerUpType === PowerUpType.RED) {
      this._drawRedPowerUp(graphics, s);
    } else {
      this._drawHeartPowerUp(graphics, s);
    }

    // 尝试加载 Sprite
    const texName = this.powerUpType === PowerUpType.BLUE ? 'textures/powerup_blue'
      : this.powerUpType === PowerUpType.RED ? 'textures/powerup_red'
      : 'textures/powerup_heart';
    resources.load(texName, ImageAsset, (err, imageAsset) => {
      if (err || !imageAsset) return;
      const texture = new Texture2D();
      texture.image = imageAsset;
      const sf = new SpriteFrame();
      sf.texture = texture;
      const oldGfx = this.node.getComponent(Graphics);
      if (oldGfx) oldGfx.destroy();
      this.scheduleOnce(() => {
        let sprite = this.node.getComponent(Sprite);
        if (!sprite) sprite = this.node.addComponent(Sprite);
        sprite.spriteFrame = sf;
      });
    });
  }

  // 绘制蓝色道具（菱形 + 闪电符号）
  private _drawBluePowerUp(graphics: Graphics, s: number): void {
    const cr = parseInt(GAME_CONFIG.BLUE_POWERUP_COLOR.slice(1, 3), 16);
    const cg = parseInt(GAME_CONFIG.BLUE_POWERUP_COLOR.slice(3, 5), 16);
    const cb = parseInt(GAME_CONFIG.BLUE_POWERUP_COLOR.slice(5, 7), 16);

    // 菱形主体
    graphics.fillColor = new Color(cr, cg, cb, 255);
    graphics.moveTo(0, s);
    graphics.lineTo(s, 0);
    graphics.lineTo(0, -s);
    graphics.lineTo(-s, 0);
    graphics.close();
    graphics.fill();

    // 内圈高亮
    graphics.fillColor = new Color(cr, cg, cb, 150);
    graphics.circle(0, 0, s * 0.4);
    graphics.fill();

    // 字母 B（简易表示）
    graphics.strokeColor = new Color(255, 255, 255, 255);
    graphics.lineWidth = 2;
    graphics.moveTo(-s * 0.3, -s * 0.3);
    graphics.lineTo(-s * 0.3, s * 0.3);
    graphics.stroke();
  }

  // 绘制红色道具（圆形 + S 符号）
  private _drawRedPowerUp(graphics: Graphics, s: number): void {
    const cr = parseInt(GAME_CONFIG.RED_POWERUP_COLOR.slice(1, 3), 16);
    const cg = parseInt(GAME_CONFIG.RED_POWERUP_COLOR.slice(3, 5), 16);
    const cb = parseInt(GAME_CONFIG.RED_POWERUP_COLOR.slice(5, 7), 16);

    // 圆形主体
    graphics.fillColor = new Color(cr, cg, cb, 255);
    graphics.circle(0, 0, s);
    graphics.fill();

    // 内圈高亮
    graphics.fillColor = new Color(cr, cg, cb, 150);
    graphics.circle(0, 0, s * 0.6);
    graphics.fill();

    // 字母 S（简易表示）
    graphics.strokeColor = new Color(255, 255, 255, 255);
    graphics.lineWidth = 2;
    graphics.moveTo(-s * 0.3, -s * 0.3);
    graphics.lineTo(-s * 0.3, s * 0.3);
    graphics.stroke();
  }

  // 绘制爱心道具（两个圆 + 底部三角）
  private _drawHeartPowerUp(graphics: Graphics, s: number): void {
    const cr = parseInt(GAME_CONFIG.HEART_POWERUP_COLOR.slice(1, 3), 16);
    const cg = parseInt(GAME_CONFIG.HEART_POWERUP_COLOR.slice(3, 5), 16);
    const cb = parseInt(GAME_CONFIG.HEART_POWERUP_COLOR.slice(5, 7), 16);

    // 左半圆
    graphics.fillColor = new Color(cr, cg, cb, 255);
    graphics.circle(-s * 0.35, s * 0.15, s * 0.45);
    graphics.fill();

    // 右半圆
    graphics.circle(s * 0.35, s * 0.15, s * 0.45);
    graphics.fill();

    // 底部三角（形成心形尖角）
    graphics.moveTo(-s * 0.75, s * 0.05);
    graphics.lineTo(0, -s * 0.75);
    graphics.lineTo(s * 0.75, s * 0.05);
    graphics.close();
    graphics.fill();

    // 高亮（左上小白点）
    graphics.fillColor = new Color(255, 255, 255, 140);
    graphics.circle(-s * 0.2, s * 0.4, s * 0.15);
    graphics.fill();
  }

  // 获取道具包围盒（用于碰撞检测）
  getBoundingBox(): { x: number; y: number; w: number; h: number } {
    const pos = this.node.position;
    const s = GAME_CONFIG.POWERUP_SIZE.width;
    return {
      x: pos.x,
      y: pos.y,
      w: s,
      h: s,
    };
  }
}
