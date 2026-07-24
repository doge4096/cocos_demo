// 玩家控制器
// 处理玩家输入、移动、自动射击、道具效果叠加
// 蓝色道具 = 增加子弹排数，红色道具 = 增大子弹尺寸 + 增加威力

import { _decorator, Component, Node, input, Input, KeyCode, Graphics, Color, Sprite, SpriteFrame, ImageAsset, Texture2D, resources } from 'cc';
import { GAME_CONFIG } from './Config';
import { BulletController, BulletMode } from './BulletController';
import { GameManager } from './GameManager';
import { AudioManager } from './AudioManager';
const { ccclass, property } = _decorator;

@ccclass('PlayerController')
export class PlayerController extends Component {
  @property
  moveSpeed: number = GAME_CONFIG.PLAYER_SPEED;

  // 当前子弹速度（由 GameManager 动态调整）
  currentBulletSpeed: number = GAME_CONFIG.BULLET_SPEED_BASE;

  // 子弹容器引用（由 MainScene 设置）
  bulletContainer: Node | null = null;

  // ==================== HP 状态 ====================
  hp: number = GAME_CONFIG.PLAYER_HP_INITIAL;       // 当前血量
  maxHp: number = GAME_CONFIG.PLAYER_HP_INITIAL;    // 血量上限

  // ==================== 道具叠加状态 ====================
  // 蓝色道具：增加子弹排数（0~3，对应 1~4 排）
  bluePowerUpStacks: number = 0;

  // 红色道具：增大子弹 + 增加威力（0~2）
  redPowerUpStacks: number = 0;

  // ==================== 私有状态 ====================
  private _fireTimer: number = 0;
  private _invincible: boolean = false;        // 是否无敌
  private _invincibleTimer: number = 0;        // 无敌剩余时间

  // 按键状态
  private _upPressed: boolean = false;
  private _downPressed: boolean = false;
  private _leftPressed: boolean = false;
  private _rightPressed: boolean = false;

  // 鼠标/触摸跟随
  private _mouseActive: boolean = false;
  private _mouseX: number = 0;
  private _mouseY: number = 0;

  // 屏幕边界（由 MainScene 设置）
  screenHalfWidth: number = GAME_CONFIG.DESIGN_WIDTH / 2;
  screenHalfHeight: number = GAME_CONFIG.DESIGN_HEIGHT / 2;

  onLoad() {
    // 绘制玩家飞机
    this._drawPlayerPlane();

    // 注册键盘事件
    input.on(Input.EventType.KEY_DOWN, this._onKeyDown, this);
    input.on(Input.EventType.KEY_UP, this._onKeyUp, this);

    // 注册鼠标/触摸跟随
    input.on(Input.EventType.MOUSE_DOWN, this._onMouseDown, this);
    input.on(Input.EventType.MOUSE_MOVE, this._onMouseMove, this);
    input.on(Input.EventType.MOUSE_UP, this._onMouseUp, this);
    input.on(Input.EventType.TOUCH_START, this._onTouchStart, this);
    input.on(Input.EventType.TOUCH_MOVE, this._onTouchMove, this);
    input.on(Input.EventType.TOUCH_END, this._onTouchEnd, this);
  }

  onDestroy() {
    // 清理事件监听
    input.off(Input.EventType.KEY_DOWN, this._onKeyDown, this);
    input.off(Input.EventType.KEY_UP, this._onKeyUp, this);
    input.off(Input.EventType.MOUSE_DOWN, this._onMouseDown, this);
    input.off(Input.EventType.MOUSE_MOVE, this._onMouseMove, this);
    input.off(Input.EventType.MOUSE_UP, this._onMouseUp, this);
    input.off(Input.EventType.TOUCH_START, this._onTouchStart, this);
    input.off(Input.EventType.TOUCH_MOVE, this._onTouchMove, this);
    input.off(Input.EventType.TOUCH_END, this._onTouchEnd, this);
  }

  update(deltaTime: number) {
    // 暂停时跳过游戏逻辑
    if (GameManager.instance?.isPaused) return;

    // 无敌闪烁计时
    this._updateInvincibility(deltaTime);

    this._handleMovement(deltaTime);
    this._handleFire(deltaTime);
  }

  // ==================== HP 和无敌 ====================

  // 是否处于无敌状态（GameManager 碰撞检测用）
  get isInvincible(): boolean { return this._invincible; }

  // 受到伤害，返回是否死亡
  takeDamage(): boolean {
    if (this._invincible) return false; // 无敌中不受伤

    this.hp--;
    // 受伤音效
    AudioManager.instance?.playSFX('player_hurt', GAME_CONFIG.SFX_PLAYER_HURT_VOLUME);
    if (this.hp <= 0) {
      this.hp = 0;
      return true; // 死亡
    }

    // 进入无敌状态
    this._invincible = true;
    this._invincibleTimer = GAME_CONFIG.PLAYER_INVINCIBLE_DURATION;
    return false;
  }

  // 拾取爱心：回复血量
  applyHeart(): boolean {
    if (this.hp >= this.maxHp) return false; // 血量已满
    this.hp = Math.min(this.maxHp, this.hp + 1);
    return true;
  }

  // 增加血量上限（击败 Boss 时调用，不回满）
  increaseMaxHp(): void {
    this.maxHp++;
  }

  // 无敌闪烁（切换 Sprite 或 Graphics 可见性，不影响 update/输入）
  private _updateInvincibility(deltaTime: number): void {
    if (!this._invincible) return;

    this._invincibleTimer -= deltaTime;
    const sprite = this.node.getComponent(Sprite);
    const graphics = this.node.getComponent(Graphics);

    if (this._invincibleTimer <= 0) {
      this._invincible = false;
      // 恢复可见
      if (sprite) sprite.enabled = true;
      if (graphics) graphics.enabled = true;
      return;
    }

    // 每 0.08 秒切换可见性
    const visible = Math.floor(this._invincibleTimer / 0.08) % 2 === 0;
    if (sprite) sprite.enabled = visible;
    if (graphics) graphics.enabled = visible;
  }

  // ==================== 道具方法 ====================

  // 拾取蓝色道具：增加子弹排数
  applyBluePowerUp(): boolean {
    if (this.bluePowerUpStacks >= GAME_CONFIG.BLUE_POWERUP_MAX_STACKS) {
      return false; // 已达上限
    }
    this.bluePowerUpStacks++;
    return true;
  }

  // 拾取红色道具：增大子弹 + 增加威力
  applyRedPowerUp(): boolean {
    if (this.redPowerUpStacks >= GAME_CONFIG.RED_POWERUP_MAX_STACKS) {
      return false; // 已达上限
    }
    this.redPowerUpStacks++;
    return true;
  }

  // 获取当前子弹排数（1~4 排）
  get currentBulletRows(): number {
    return Math.min(1 + this.bluePowerUpStacks, GAME_CONFIG.BULLET_ROW_MAX);
  }

  // 获取当前子弹威力
  get currentBulletPower(): number {
    return GAME_CONFIG.BULLET_POWER_BASE
      + this.redPowerUpStacks * GAME_CONFIG.RED_POWERUP_DAMAGE_INCREASE;
  }

  // 获取当前子弹尺寸（考虑红色道具加成）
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

  // 绘制玩家飞机 —— Sprite 优先，Graphics 兜底
  private _drawPlayerPlane(): void {
    // 先用 Graphics 绘制（确保游戏立即可见）
    this._drawPlayerPlaneFallback();

    // 尝试加载 Sprite 图片（素材放入 assets/resources/textures/player.png）
    resources.load('textures/player', ImageAsset, (err, imageAsset) => {
      if (err || !imageAsset) {
        console.log('[Sprite] 玩家图片未找到（可选，放入 assets/resources/textures/player.png 即可启用）');
        return;
      }
      const texture = new Texture2D();
      texture.image = imageAsset;
      const sf = new SpriteFrame();
      sf.texture = texture;
      const oldGfx = this.node.getComponent(Graphics);
      if (oldGfx) oldGfx.destroy();
      // 延迟一帧等 Graphics 销毁完成，避免同节点渲染组件冲突
      this.scheduleOnce(() => {
        let sprite = this.node.getComponent(Sprite);
        if (!sprite) sprite = this.node.addComponent(Sprite);
        sprite.spriteFrame = sf;
      });
      console.log('[Sprite] 玩家飞机图片加载成功');
    });
  }

  // Graphics 兜底绘制
  private _drawPlayerPlaneFallback(): void {
    const graphics = this.node.addComponent(Graphics);
    const w = GAME_CONFIG.PLAYER_SIZE.width / 2;
    const h = GAME_CONFIG.PLAYER_SIZE.height / 2;

    const cr = parseInt(GAME_CONFIG.PLAYER_COLOR.slice(1, 3), 16);
    const cg = parseInt(GAME_CONFIG.PLAYER_COLOR.slice(3, 5), 16);
    const cb = parseInt(GAME_CONFIG.PLAYER_COLOR.slice(5, 7), 16);
    graphics.fillColor = new Color(cr, cg, cb, 255);
    graphics.moveTo(0, h);
    graphics.lineTo(-w * 0.8, -h);
    graphics.lineTo(w * 0.8, -h);
    graphics.close();
    graphics.fill();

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

  // 处理移动输入（键盘 + 鼠标/触摸跟随）
  private _handleMovement(deltaTime: number): void {
    const pos = this.node.position;
    const halfW = GAME_CONFIG.PLAYER_SIZE.width / 2;
    const halfH = GAME_CONFIG.PLAYER_SIZE.height / 2;
    let targetX = pos.x;
    let targetY = pos.y;

    // 鼠标/触摸跟随优先
    if (this._mouseActive) {
      targetX = this._mouseX;
      targetY = this._mouseY;
    }

    // 键盘输入叠加
    let kdx = 0, kdy = 0;
    if (this._leftPressed) kdx -= 1;
    if (this._rightPressed) kdx += 1;
    if (this._upPressed) kdy += 1;
    if (this._downPressed) kdy -= 1;

    if (kdx !== 0 || kdy !== 0) {
      // 归一化
      if (kdx !== 0 && kdy !== 0) { kdx /= Math.SQRT2; kdy /= Math.SQRT2; }
      // 键盘时覆盖鼠标位置
      if (this._mouseActive) {
        // 键盘偏移叠加到当前鼠标位置
        targetX = pos.x + kdx * this.moveSpeed * deltaTime;
        targetY = pos.y + kdy * this.moveSpeed * deltaTime;
      } else {
        targetX = pos.x + kdx * this.moveSpeed * deltaTime;
        targetY = pos.y + kdy * this.moveSpeed * deltaTime;
      }
      this._mouseActive = false; // 键盘操作时退出鼠标跟随
    }

    // 平滑向目标位置移动（鼠标模式），键盘模式直接设置
    if (this._mouseActive && kdx === 0 && kdy === 0) {
      const lerpSpeed = 8;
      const newX = lerpF(pos.x, targetX, Math.min(1, lerpSpeed * deltaTime));
      const newY = lerpF(pos.y, targetY, Math.min(1, lerpSpeed * deltaTime));
      this.node.setPosition(
        clamp(newX, -this.screenHalfWidth + halfW, this.screenHalfWidth - halfW),
        clamp(newY, -this.screenHalfHeight + halfH, this.screenHalfHeight - halfH),
        0
      );
    } else {
      this.node.setPosition(
        clamp(targetX, -this.screenHalfWidth + halfW, this.screenHalfWidth - halfW),
        clamp(targetY, -this.screenHalfHeight + halfH, this.screenHalfHeight - halfH),
        0
      );
    }
  }

  // 自动射击逻辑
  private _handleFire(deltaTime: number): void {
    this._fireTimer += deltaTime;
    if (this._fireTimer >= GAME_CONFIG.FIRE_INTERVAL_BASE) {
      this._fireTimer = 0;
      this._fireBullet();
    }
  }

  // 发射子弹（支持多排）
  private _fireBullet(): void {
    if (!this.bulletContainer) return;

    // 射击音效
    AudioManager.instance?.playSFX('shoot', GAME_CONFIG.SFX_SHOOT_VOLUME);

    const size = this.currentBulletSize;
    const rows = this.currentBulletRows;
    const power = this.currentBulletPower;
    const spacing = GAME_CONFIG.BULLET_ROW_SPACING;
    const pos = this.node.position.clone();
    const startY = pos.y + GAME_CONFIG.PLAYER_SIZE.height / 2;

    // 多排子弹，X 方向均匀分布
    const totalWidth = (rows - 1) * spacing;
    const startX = pos.x - totalWidth / 2;

    for (let i = 0; i < rows; i++) {
      const bulletNode = new Node('PlayerBullet');
      const bulletCtrl = bulletNode.addComponent(BulletController);
      bulletCtrl.init({
        speed: this.currentBulletSpeed,
        direction: 1, // 向上
        color: GAME_CONFIG.BULLET_COLOR,
        width: size.width,
        height: size.height,
        power: power,
        mode: BulletMode.STRAIGHT,
      });
      bulletNode.setPosition(startX + i * spacing, startY, 0);
      bulletNode.setParent(this.bulletContainer);
    }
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

  // ==================== 鼠标/触摸跟随 ====================

  private _onMouseDown(event: any): void {
    this._mouseActive = true;
    this._updateMousePos(event);
  }
  private _onMouseMove(event: any): void {
    if (!this._mouseActive) return;
    this._updateMousePos(event);
  }
  private _onMouseUp(): void {
    this._mouseActive = false;
  }
  private _onTouchStart(event: any): void {
    this._mouseActive = true;
    const touch = event.touch;
    if (touch) this._updateTouchPos(touch);
  }
  private _onTouchMove(event: any): void {
    if (!this._mouseActive) return;
    const touch = event.touch;
    if (touch) this._updateTouchPos(touch);
  }
  private _onTouchEnd(): void {
    this._mouseActive = false;
  }

  private _updateMousePos(event: any): void {
    const loc = event.getUILocation();
    this._mouseX = loc.x - this.screenHalfWidth;
    this._mouseY = loc.y - this.screenHalfHeight;
  }
  private _updateTouchPos(touch: any): void {
    const loc = touch.getUILocation();
    this._mouseX = loc.x - this.screenHalfWidth;
    this._mouseY = loc.y - this.screenHalfHeight;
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

// 辅助函数
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
function lerpF(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}
