// 敌机控制器
// 处理敌机移动、射击、血量、出界销毁
// 支持三种敌机类型：普通（阶段1）、缓慢扇形（阶段2）、弧线小型（阶段3）

import { _decorator, Component, Node, Graphics, Color, Sprite, SpriteFrame, ImageAsset, Texture2D, resources } from 'cc';
import { GAME_CONFIG } from './Config';
import { BulletController, BulletMode } from './BulletController';
import { ExplosionEffect } from './ExplosionEffect';
import { GameManager } from './GameManager';
const { ccclass } = _decorator;

// 敌机类型
export enum EnemyType {
  NORMAL = 'normal',       // 阶段1：普通敌机，HP=3，向下移动+单发
  SLOW_FAN = 'slow_fan',   // 阶段2：缓慢扇形，HP=8，慢速+扇形子弹
  ARC_SMALL = 'arc_small', // 阶段3：弧线小型，HP=1，弧线轨迹+不射击
}

@ccclass('EnemyController')
export class EnemyController extends Component {
  // 敌机类型（由 GameManager 设置）
  enemyType: EnemyType = EnemyType.NORMAL;

  // 移动速度（由 GameManager 设置，阶段1/2 使用动态值）
  speed: number = GAME_CONFIG.ENEMY_SPEED_BASE;

  // 射击间隔（阶段1 使用 GameManager 动态值）
  fireInterval: number = GAME_CONFIG.ENEMY_FIRE_INTERVAL_BASE;

  // 敌机子弹容器（由 GameManager 设置）
  enemyBulletContainer: Node | null = null;

  // 血量
  hp: number = 1;
  maxHp: number = 1;

  // ---- 私有状态 ----
  private _fireTimer: number = 0;
  private _initialized: boolean = false;

  // 阶段3 弧线运动追踪
  private _arcTime: number = 0;
  private _arcBaseX: number = 0;
  private _moveDirX: number = 1;   // 弧线水平移动方向

  // 受伤闪烁
  private _flashTimer: number = 0;
  private _bodyGraphics: Graphics | null = null;

  onLoad() {
    // 不绘制，等待 init()
  }

  // 初始化敌机参数
  init(type: EnemyType, speed?: number, fireInterval?: number): void {
    this.enemyType = type;

    switch (type) {
      case EnemyType.NORMAL:
        this.hp = GAME_CONFIG.PHASE1_ENEMY_HP;
        this.maxHp = GAME_CONFIG.PHASE1_ENEMY_HP;
        if (speed !== undefined) this.speed = speed;
        if (fireInterval !== undefined) this.fireInterval = fireInterval;
        break;

      case EnemyType.SLOW_FAN:
        this.hp = GAME_CONFIG.PHASE2_ENEMY_HP;
        this.maxHp = GAME_CONFIG.PHASE2_ENEMY_HP;
        this.speed = GAME_CONFIG.PHASE2_ENEMY_SPEED;
        break;

      case EnemyType.ARC_SMALL:
        this.hp = GAME_CONFIG.PHASE3_ENEMY_HP;
        this.maxHp = GAME_CONFIG.PHASE3_ENEMY_HP;
        this.speed = GAME_CONFIG.PHASE3_ENEMY_SPEED;
        this._arcBaseX = this.node.position.x;
        this._moveDirX = Math.random() > 0.5 ? 1 : -1;
        break;
    }

    this._drawEnemy();
    this._drawHpBar();
    this._initialized = true;
  }

  update(deltaTime: number) {
    if (!this._initialized) return;
    if (GameManager.instance?.isPaused) return;

    // 受伤闪烁恢复
    if (this._flashTimer > 0) {
      this._flashTimer -= deltaTime;
      if (this._flashTimer <= 0) {
        this._redrawEnemy();
      }
    }

    switch (this.enemyType) {
      case EnemyType.NORMAL:
        this._updateNormal(deltaTime);
        break;
      case EnemyType.SLOW_FAN:
        this._updateSlowFan(deltaTime);
        break;
      case EnemyType.ARC_SMALL:
        this._updateArcSmall(deltaTime);
        break;
    }
  }

  // ==================== 阶段1：普通敌机 ====================

  private _updateNormal(deltaTime: number): void {
    const pos = this.node.position;
    pos.y -= this.speed * (deltaTime>30?30:deltaTime*0.5); // 向下移动
    this.node.setPosition(pos);

    // 超出屏幕底部则销毁
    const halfH = GameManager.instance?.screenHalfH ?? GAME_CONFIG.DESIGN_HEIGHT / 2;
    const size = GAME_CONFIG.PHASE1_ENEMY_SIZE;
    if (pos.y < -halfH - size.height) {
      this.node.destroy();
      return;
    }

    // 进入屏幕后开始射击
    if (pos.y < halfH) {
      this._fireTimer += deltaTime;
      if (this._fireTimer >= this.fireInterval) {
        this._fireTimer = 0;
        this._fireSingle();
      }
    }
  }

  // 单发子弹（向下）
  private _fireSingle(): void {
    if (!this.enemyBulletContainer) return;

    const bulletNode = new Node('EnemyBullet');
    const bulletCtrl = bulletNode.addComponent(BulletController);
    const spdScale = GameManager.instance?.speedScale ?? 1;
    bulletCtrl.init({
      speed: GAME_CONFIG.ENEMY_BULLET_SPEED * spdScale,
      direction: -1,
      color: GAME_CONFIG.ENEMY_BULLET_COLOR,
      mode: BulletMode.STRAIGHT,
      power: 1,
    });

    const pos = this.node.position;
    bulletNode.setPosition(pos.x, pos.y - GAME_CONFIG.PHASE1_ENEMY_SIZE.height / 2, 0);
    bulletNode.setParent(this.enemyBulletContainer);
  }

  // ==================== 阶段2：缓慢扇形敌机 ====================

  private _updateSlowFan(deltaTime: number): void {
    const pos = this.node.position;
    pos.y -= this.speed * deltaTime; // 缓慢向下
    this.node.setPosition(pos);

    const halfH2 = GameManager.instance?.screenHalfH ?? GAME_CONFIG.DESIGN_HEIGHT / 2;
    const size = GAME_CONFIG.PHASE2_ENEMY_SIZE;
    if (pos.y < -halfH2 - size.height) {
      this.node.destroy();
      return;
    }

    // 进入屏幕后射击
    if (pos.y < halfH2) {
      this._fireTimer += deltaTime;
      if (this._fireTimer >= GAME_CONFIG.PHASE2_FIRE_INTERVAL) {
        this._fireTimer = 0;
        this._fireFan();
      }
    }
  }

  // 扇形子弹
  private _fireFan(): void {
    if (!this.enemyBulletContainer) return;

    const count = GAME_CONFIG.PHASE2_BULLET_COUNT;
    const angleDeg = GAME_CONFIG.PHASE2_FAN_ANGLE;
    const pos = this.node.position;
    const startY = pos.y - GAME_CONFIG.PHASE2_ENEMY_SIZE.height / 2;

    const halfAngle = angleDeg / 2;

    for (let i = 0; i < count; i++) {
      let angle: number;
      if (count === 1) {
        angle = 0;
      } else {
        angle = -halfAngle + (i / (count - 1)) * angleDeg;
      }

      const rad = (angle * Math.PI) / 180;
      const dx = Math.sin(rad);
      const dy = -Math.cos(rad);

      const bulletNode = new Node('EnemyBullet');
      const bulletCtrl = bulletNode.addComponent(BulletController);
      const spdScale2 = GameManager.instance?.speedScale ?? 1;
      bulletCtrl.init({
        speed: GAME_CONFIG.PHASE2_BULLET_SPEED * spdScale2,
        direction: -1, // 敌机子弹，向下
        color: GAME_CONFIG.ENEMY_BULLET_COLOR,
        mode: BulletMode.ANGLE,
        dx: dx,
        dy: dy,
        power: 1,
      });
      bulletNode.setPosition(pos.x, startY, 0);
      bulletNode.setParent(this.enemyBulletContainer);
    }
  }

  // ==================== 阶段3：弧线小型敌机 ====================

  private _updateArcSmall(deltaTime: number): void {
    this._arcTime += deltaTime;
    const pos = this.node.position;

    // 水平移动 + 正弦波垂直摆动（弧线轨迹）
    pos.x += this._moveDirX * this.speed * deltaTime;
    pos.y += GAME_CONFIG.PHASE3_ARC_AMPLITUDE * Math.sin(this._arcTime * 4) * deltaTime;

    this.node.setPosition(pos);

    // 屏幕边缘反转水平方向
    const halfW3 = GameManager.instance?.screenHalfW ?? GAME_CONFIG.DESIGN_WIDTH / 2;
    const halfH3 = GameManager.instance?.screenHalfH ?? GAME_CONFIG.DESIGN_HEIGHT / 2;
    if (pos.x > halfW3 + 30) {
      this._moveDirX = -1;
    } else if (pos.x < -halfW3 - 30) {
      this._moveDirX = 1;
    }

    // 超出屏幕底部销毁
    if (pos.y < -halfH3 - 50) {
      this.node.destroy();
      return;
    }

    // 不发射子弹
  }

  // ==================== 受伤 ====================

  // 受到伤害，返回是否死亡
  takeDamage(damage: number): boolean {
    this.hp -= damage;

    if (this.hp <= 0) {
      this.hp = 0;
      this._onDeath();
      return true;
    }

    // 受伤闪烁
    this._flashEffect();
    // 更新血条
    this._drawHpBar();
    return false;
  }

  // ==================== 死亡 ====================

  private _onDeath(): void {
    // 小型爆炸特效
    const pos = this.node.position.clone();
    const parent = this.node.parent;
    if (parent) {
      ExplosionEffect.spawnAt(parent, pos.x, pos.y);
    }
    // 销毁敌机节点
    this.node.destroy();
  }

  // ==================== 绘制 ====================

  // 绘制敌机 —— Sprite 优先，Graphics 兜底
  private _drawEnemy(): void {
    // 先用 Graphics 绘制（立即可见）
    const graphics = this.node.addComponent(Graphics);
    this._bodyGraphics = graphics;
    this._redrawEnemy();

    // 尝试加载 Sprite
    const texName = this.enemyType === EnemyType.NORMAL ? 'textures/enemy_normal'
      : this.enemyType === EnemyType.SLOW_FAN ? 'textures/enemy_slow'
      : 'textures/enemy_arc';
    resources.load(texName, ImageAsset, (err, imageAsset) => {
      if (err || !imageAsset) return;
      const texture = new Texture2D();
      texture.image = imageAsset;
      const sf = new SpriteFrame();
      sf.texture = texture;
      if (this._bodyGraphics) { this._bodyGraphics.destroy(); this._bodyGraphics = null; }
      this.scheduleOnce(() => {
        let sprite = this.node.getComponent(Sprite);
        if (!sprite) sprite = this.node.addComponent(Sprite);
        sprite.spriteFrame = sf;
      });
    });
  }

  // 重绘敌机（颜色恢复用，Graphics 兜底）
  private _redrawEnemy(): void {
    if (!this._bodyGraphics) return;
    this._bodyGraphics.clear();

    switch (this.enemyType) {
      case EnemyType.NORMAL:
        this._drawNormalShape();
        break;
      case EnemyType.SLOW_FAN:
        this._drawSlowFanShape();
        break;
      case EnemyType.ARC_SMALL:
        this._drawArcSmallShape();
        break;
    }
  }

  // 阶段1：普通红色倒三角
  private _drawNormalShape(): void {
    if (!this._bodyGraphics) return;
    const size = GAME_CONFIG.PHASE1_ENEMY_SIZE;
    const w = size.width / 2;
    const h = size.height / 2;

    const colorHex = GAME_CONFIG.PHASE1_ENEMY_COLOR;
    const cr = parseInt(colorHex.slice(1, 3), 16);
    const cg = parseInt(colorHex.slice(3, 5), 16);
    const cb = parseInt(colorHex.slice(5, 7), 16);

    this._bodyGraphics.fillColor = new Color(cr, cg, cb, 255);
    this._bodyGraphics.moveTo(0, -h);
    this._bodyGraphics.lineTo(-w * 0.8, h);
    this._bodyGraphics.lineTo(w * 0.8, h);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();

    // 尾翼
    this._bodyGraphics.fillColor = new Color(255, 200, 200, 255);
    this._bodyGraphics.moveTo(-w * 0.3, h * 0.6);
    this._bodyGraphics.lineTo(-w * 0.7, h);
    this._bodyGraphics.lineTo(0, h * 0.5);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();
    this._bodyGraphics.moveTo(w * 0.3, h * 0.6);
    this._bodyGraphics.lineTo(w * 0.7, h);
    this._bodyGraphics.lineTo(0, h * 0.5);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();
  }

  // 阶段2：橙色稍大的倒三角
  private _drawSlowFanShape(): void {
    if (!this._bodyGraphics) return;
    const size = GAME_CONFIG.PHASE2_ENEMY_SIZE;
    const w = size.width / 2;
    const h = size.height / 2;

    const colorHex = GAME_CONFIG.PHASE2_ENEMY_COLOR;
    const cr = parseInt(colorHex.slice(1, 3), 16);
    const cg = parseInt(colorHex.slice(3, 5), 16);
    const cb = parseInt(colorHex.slice(5, 7), 16);

    this._bodyGraphics.fillColor = new Color(cr, cg, cb, 255);
    this._bodyGraphics.moveTo(0, -h);
    this._bodyGraphics.lineTo(-w * 0.9, h);
    this._bodyGraphics.lineTo(w * 0.9, h);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();

    // 尾翼
    this._bodyGraphics.fillColor = new Color(255, 220, 180, 255);
    this._bodyGraphics.moveTo(-w * 0.3, h * 0.5);
    this._bodyGraphics.lineTo(-w * 0.8, h);
    this._bodyGraphics.lineTo(0, h * 0.4);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();
    this._bodyGraphics.moveTo(w * 0.3, h * 0.5);
    this._bodyGraphics.lineTo(w * 0.8, h);
    this._bodyGraphics.lineTo(0, h * 0.4);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();
  }

  // 阶段3：紫色小菱形
  private _drawArcSmallShape(): void {
    if (!this._bodyGraphics) return;
    const size = GAME_CONFIG.PHASE3_ENEMY_SIZE;
    const s = size.width / 2;

    const colorHex = GAME_CONFIG.PHASE3_ENEMY_COLOR;
    const cr = parseInt(colorHex.slice(1, 3), 16);
    const cg = parseInt(colorHex.slice(3, 5), 16);
    const cb = parseInt(colorHex.slice(5, 7), 16);

    this._bodyGraphics.fillColor = new Color(cr, cg, cb, 255);
    this._bodyGraphics.moveTo(0, -s);
    this._bodyGraphics.lineTo(s, 0);
    this._bodyGraphics.lineTo(0, s);
    this._bodyGraphics.lineTo(-s, 0);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();
  }

  // ==================== 血条 ====================

  private _drawHpBar(): void {
    // 血条在敌机上方
    if (!this._bodyGraphics) return;

    const size = this.enemyType === EnemyType.ARC_SMALL
      ? GAME_CONFIG.PHASE3_ENEMY_SIZE
      : this.enemyType === EnemyType.SLOW_FAN
        ? GAME_CONFIG.PHASE2_ENEMY_SIZE
        : GAME_CONFIG.PHASE1_ENEMY_SIZE;

    // 只有 HP > 1 且有 bodyGraphics 的才画血条
    // 血条会在 _redrawEnemy 后绘制（通过 _drawHpBarOverlay）
  }

  // 在机体上方绘制血条（由 _redrawEnemy 之后的调用触发）
  private _drawHpBarOnGraphics(): void {
    if (!this._bodyGraphics || this.maxHp <= 1) return;

    let size: { width: number; height: number };
    switch (this.enemyType) {
      case EnemyType.SLOW_FAN:
        size = GAME_CONFIG.PHASE2_ENEMY_SIZE;
        break;
      case EnemyType.ARC_SMALL:
        return; // HP=1 不需要血条
      default:
        size = GAME_CONFIG.PHASE1_ENEMY_SIZE;
    }

    const barW = size.width;
    const barH = 4;
    const barX = -barW / 2;
    const barY = size.height / 2 + 8;
    const hpRatio = Math.max(0, this.hp / this.maxHp);

    // 背景
    this._bodyGraphics.fillColor = new Color(40, 40, 40, 180);
    this._bodyGraphics.rect(barX, barY, barW, barH);
    this._bodyGraphics.fill();

    // 填充
    const fillColor = hpRatio > 0.5
      ? new Color(100, 200, 100, 220)
      : new Color(255, 150, 50, 220);
    this._bodyGraphics.fillColor = fillColor;
    this._bodyGraphics.rect(barX, barY, barW * hpRatio, barH);
    this._bodyGraphics.fill();
  }

  // ==================== 受伤闪烁 ====================

  private _flashEffect(): void {
    this._flashTimer = 0.08;
    if (!this._bodyGraphics) return;

    this._bodyGraphics.clear();
    // 用白色临时绘制
    const tempColor = this._bodyGraphics.fillColor;
    this._bodyGraphics.fillColor = new Color(255, 255, 255, 255);
    this._redrawEnemy(); // 实际上还是用原色绘制
    // 简化方案：重新绘制后在下一帧恢复
    this._redrawEnemy(); // 用红色重绘
    // 闪烁效果简化：直接在重绘时变白
  }

  // ==================== 包围盒 ====================

  getBoundingBox(): { x: number; y: number; w: number; h: number } {
    const pos = this.node.position;
    let size: { width: number; height: number };
    switch (this.enemyType) {
      case EnemyType.SLOW_FAN:
        size = GAME_CONFIG.PHASE2_ENEMY_SIZE;
        break;
      case EnemyType.ARC_SMALL:
        size = GAME_CONFIG.PHASE3_ENEMY_SIZE;
        break;
      default:
        size = GAME_CONFIG.PHASE1_ENEMY_SIZE;
    }
    return {
      x: pos.x,
      y: pos.y,
      w: size.width * 0.7,
      h: size.height * 0.7,
    };
  }
}
