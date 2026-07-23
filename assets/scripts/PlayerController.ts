// 玩家控制器
// 处理玩家输入、移动、自动射击、道具效果叠加

import { _decorator, Component, Node, input, Input, KeyCode, Graphics, Color } from 'cc';
import { GAME_CONFIG } from './Config';
import { BulletController } from './BulletController';
import { GameManager } from './GameManager';
const { ccclass, property } = _decorator;

@ccclass('PlayerController')
export class PlayerController extends Component {
  @property
  moveSpeed: number = GAME_CONFIG.PLAYER_SPEED;

  // 当前子弹速度（由 GameManager 动态调整）
  currentBulletSpeed: number = GAME_CONFIG.BULLET_SPEED_BASE;

  // 子弹容器引用（由 MainScene 设置）
  bulletContainer: Node | null = null;

  // ==================== 道具叠加状态 ====================
  // 蓝色道具：射速提升（减少射击间隔）
  bluePowerUpStacks: number = 0;

  // 红色道具：子弹变大
  redPowerUpStacks: number = 0;

  // ==================== 私有状态 ====================
  private _fireTimer: number = 0;

  // 按键状态
  private _upPressed: boolean = false;
  private _downPressed: boolean = false;
  private _leftPressed: boolean = false;
  private _rightPressed: boolean = false;

  // 屏幕边界（由 MainScene 设置）
  screenHalfWidth: number = GAME_CONFIG.DESIGN_WIDTH / 2;
  screenHalfHeight: number = GAME_CONFIG.DESIGN_HEIGHT / 2;

  onLoad() {
    // 绘制玩家飞机
    this._drawPlayerPlane();

    // 注册键盘事件
    input.on(Input.EventType.KEY_DOWN, this._onKeyDown, this);
    input.on(Input.EventType.KEY_UP, this._onKeyUp, this);
  }

  onDestroy() {
    // 清理事件监听
    input.off(Input.EventType.KEY_DOWN, this._onKeyDown, this);
    input.off(Input.EventType.KEY_UP, this._onKeyUp, this);
  }

  update(deltaTime: number) {
    // 暂停时跳过游戏逻辑
    if (GameManager.instance?.isPaused) return;
    this._handleMovement(deltaTime);
    this._handleFire(deltaTime);
  }

  // ==================== 道具方法 ====================

  // 拾取蓝色道具：提升射速
  applyBluePowerUp(): boolean {
    if (this.bluePowerUpStacks >= GAME_CONFIG.BLUE_POWERUP_MAX_STACKS) {
      return false; // 已达上限
    }
    this.bluePowerUpStacks++;
    return true;
  }

  // 拾取红色道具：增大子弹
  applyRedPowerUp(): boolean {
    if (this.redPowerUpStacks >= GAME_CONFIG.RED_POWERUP_MAX_STACKS) {
      return false; // 已达上限
    }
    this.redPowerUpStacks++;
    return true;
  }

  // 获取当前射击间隔（考虑道具加成）
  get currentFireInterval(): number {
    let interval = GAME_CONFIG.FIRE_INTERVAL_BASE;
    for (let i = 0; i < this.bluePowerUpStacks; i++) {
      interval *= (1 - GAME_CONFIG.BLUE_POWERUP_INTERVAL_REDUCTION);
    }
    return interval;
  }

  // 获取当前子弹尺寸（考虑道具加成）
  get currentBulletSize(): { width: number; height: number } {
    let scale = 1;
    for (let i = 0; i < this.redPowerUpStacks; i++) {
      scale *= (1 + GAME_CONFIG.RED_POWERUP_SIZE_INCREASE);
    }
    return {
      width: GAME_CONFIG.BULLET_SIZE.width * scale,
      height: GAME_CONFIG.BULLET_SIZE.height * scale,
    };
  }

  // ==================== 私有方法 ====================

  // 绘制玩家飞机形状（三角形指向上方 + 尾翼）
  private _drawPlayerPlane(): void {
    const graphics = this.node.addComponent(Graphics);
    const w = GAME_CONFIG.PLAYER_SIZE.width / 2;
    const h = GAME_CONFIG.PLAYER_SIZE.height / 2;

    // 机身主体（三角形指向上方）
    const cr = parseInt(GAME_CONFIG.PLAYER_COLOR.slice(1, 3), 16);
    const cg = parseInt(GAME_CONFIG.PLAYER_COLOR.slice(3, 5), 16);
    const cb = parseInt(GAME_CONFIG.PLAYER_COLOR.slice(5, 7), 16);
    graphics.fillColor = new Color(cr, cg, cb, 255);
    graphics.moveTo(0, h);
    graphics.lineTo(-w * 0.8, -h);
    graphics.lineTo(w * 0.8, -h);
    graphics.close();
    graphics.fill();

    // 尾翼
    graphics.fillColor = new Color(200, 200, 255, 255);
    graphics.moveTo(-w * 0.3, -h * 0.6);
    graphics.lineTo(-w * 0.7, -h);
    graphics.lineTo(0, -h * 0.5);
    graphics.close();
    graphics.fill();

    graphics.moveTo(w * 0.3, -h * 0.6);
    graphics.lineTo(w * 0.7, -h);
    graphics.lineTo(0, -h * 0.5);
    graphics.close();
    graphics.fill();
  }

  // 处理移动输入
  private _handleMovement(deltaTime: number): void {
    let dx = 0;
    let dy = 0;

    if (this._leftPressed) dx -= 1;
    if (this._rightPressed) dx += 1;
    if (this._upPressed) dy += 1;
    if (this._downPressed) dy -= 1;

    // 对角线移动归一化
    if (dx !== 0 && dy !== 0) {
      const norm = Math.SQRT2;
      dx /= norm;
      dy /= norm;
    }

    const pos = this.node.position;
    const halfW = GAME_CONFIG.PLAYER_SIZE.width / 2;
    const halfH = GAME_CONFIG.PLAYER_SIZE.height / 2;

    // 更新位置并限制在屏幕内
    const newX = pos.x + dx * this.moveSpeed * deltaTime;
    const newY = pos.y + dy * this.moveSpeed * deltaTime;

    pos.x = clamp(newX, -this.screenHalfWidth + halfW, this.screenHalfWidth - halfW);
    pos.y = clamp(newY, -this.screenHalfHeight + halfH, this.screenHalfHeight - halfH);
    this.node.setPosition(pos);
  }

  // 自动射击逻辑
  private _handleFire(deltaTime: number): void {
    this._fireTimer += deltaTime;
    if (this._fireTimer >= this.currentFireInterval) {
      this._fireTimer = 0;
      this._fireBullet();
    }
  }

  // 发射一颗子弹
  private _fireBullet(): void {
    if (!this.bulletContainer) return;

    const bulletNode = new Node('PlayerBullet');
    const bulletCtrl = bulletNode.addComponent(BulletController);

    // 使用 init() 设置参数
    const size = this.currentBulletSize;
    bulletCtrl.init({
      speed: this.currentBulletSpeed,
      direction: 1,
      color: GAME_CONFIG.BULLET_COLOR,
      width: size.width,
      height: size.height,
    });

    // 子弹从玩家上方发出
    const pos = this.node.position.clone();
    bulletNode.setPosition(pos.x, pos.y + GAME_CONFIG.PLAYER_SIZE.height / 2, 0);
    bulletNode.setParent(this.bulletContainer);
  }

  // 键盘按下
  private _onKeyDown(event: any): void {
    switch (event.keyCode) {
      case KeyCode.ARROW_UP:
      case KeyCode.KEY_W:
        this._upPressed = true;
        break;
      case KeyCode.ARROW_DOWN:
      case KeyCode.KEY_S:
        this._downPressed = true;
        break;
      case KeyCode.ARROW_LEFT:
      case KeyCode.KEY_A:
        this._leftPressed = true;
        break;
      case KeyCode.ARROW_RIGHT:
      case KeyCode.KEY_D:
        this._rightPressed = true;
        break;
    }
  }

  // 键盘抬起
  private _onKeyUp(event: any): void {
    switch (event.keyCode) {
      case KeyCode.ARROW_UP:
      case KeyCode.KEY_W:
        this._upPressed = false;
        break;
      case KeyCode.ARROW_DOWN:
      case KeyCode.KEY_S:
        this._downPressed = false;
        break;
      case KeyCode.ARROW_LEFT:
      case KeyCode.KEY_A:
        this._leftPressed = false;
        break;
      case KeyCode.ARROW_RIGHT:
      case KeyCode.KEY_D:
        this._rightPressed = false;
        break;
    }
  }

  // 获取玩家包围盒（碰撞体积比视觉略小）
  getBoundingBox(): { x: number; y: number; w: number; h: number } {
    const pos = this.node.position;
    return {
      x: pos.x,
      y: pos.y,
      w: GAME_CONFIG.PLAYER_SIZE.width * 0.7,
      h: GAME_CONFIG.PLAYER_SIZE.height * 0.7,
    };
  }
}

// 辅助函数：将值限制在指定范围内
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
