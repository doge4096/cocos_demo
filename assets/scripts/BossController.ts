// Boss 控制器
// 处理 Boss 移动、射击模式、血量、颜色渐变、死亡爆炸
// 三种 Boss 各有不同的移动方式和弹幕模式

import { _decorator, Component, Node, Graphics, Color, Sprite, SpriteFrame, ImageAsset, Texture2D, resources } from 'cc';
import { GAME_CONFIG } from './Config';
import { BulletController, BulletMode } from './BulletController';
import { ExplosionEffect } from './ExplosionEffect';
import { GameManager } from './GameManager';
import { AudioManager } from './AudioManager';
const { ccclass } = _decorator;

// Boss 编号
export enum BossId {
  BOSS_1 = 1,
  BOSS_2 = 2,
  BOSS_3 = 3,
}

@ccclass('BossController')
export class BossController extends Component {
  // Boss 编号（由 GameManager 设置）
  bossId: BossId = BossId.BOSS_1;

  // 当前血量
  hp: number = 30;

  // 最大血量
  maxHp: number = 30;

  // 移动速度
  speed: number = 50;

  // 射击间隔
  fireInterval: number = 0.5;

  // 敌机子弹容器（Boss 子弹放入此容器）
  enemyBulletContainer: Node | null = null;

  // 移动方向向量
  moveDirX: number = 1;   // 1=右，-1=左
  moveDirY: number = 0;   // Boss3 斜向移动用

  // ---- 私有状态 ----
  private _fireTimer: number = 0;
  private _colorTime: number = 0;
  private _bodyGraphics: Graphics | null = null;
  private _hpBarGraphics: Graphics | null = null;
  private _initialized: boolean = false;
  private _flashTimer: number = 0;    // 受伤闪烁计时器

  // 移动边界（上半区）
  private _moveLeft: number = 0;
  private _moveRight: number = 0;
  private _moveTop: number = 0;
  private _moveBottom: number = 0;

  onLoad() {
    // 等待 init() 调用
  }

  // 根据 BossId 初始化参数
  init(id: BossId): void {
    this.bossId = id;

    const halfW = GAME_CONFIG.BOSS_SIZE.width / 2;
    const halfH = GAME_CONFIG.BOSS_SIZE.height / 2;

    // 移动边界：水平全屏，垂直限制在上半区
    this._moveLeft = -GAME_CONFIG.DESIGN_WIDTH / 2 + halfW;
    this._moveRight = GAME_CONFIG.DESIGN_WIDTH / 2 - halfW;
    this._moveTop = GAME_CONFIG.BOSS_MOVE_TOP - halfH;
    this._moveBottom = GAME_CONFIG.BOSS_MOVE_BOTTOM + halfH;

    switch (id) {
      case BossId.BOSS_1:
        this.hp = GAME_CONFIG.BOSS1_HP;
        this.maxHp = GAME_CONFIG.BOSS1_HP;
        this.speed = GAME_CONFIG.BOSS1_SPEED;
        this.fireInterval = GAME_CONFIG.BOSS1_FIRE_INTERVAL;
        this.moveDirX = 1;
        this.moveDirY = 0;
        break;

      case BossId.BOSS_2:
        this.hp = GAME_CONFIG.BOSS2_HP;
        this.maxHp = GAME_CONFIG.BOSS2_HP;
        this.speed = GAME_CONFIG.BOSS2_SPEED;
        this.fireInterval = GAME_CONFIG.BOSS2_FIRE_INTERVAL;
        this.moveDirX = 1;
        this.moveDirY = 0;
        break;

      case BossId.BOSS_3:
        this.hp = GAME_CONFIG.BOSS3_HP;
        this.maxHp = GAME_CONFIG.BOSS3_HP;
        this.speed = GAME_CONFIG.BOSS3_SPEED;
        this.fireInterval = GAME_CONFIG.BOSS3_FIRE_INTERVAL;
        this.moveDirX = 1;
        this.moveDirY = 0.7;  // 斜向移动
        break;
    }

    this._drawBoss();
    this._createHpBar();
    this._initialized = true;
  }

  update(deltaTime: number) {
    if (!this._initialized) return;
    if (GameManager.instance?.isPaused) return;

    // 受伤闪烁计时
    if (this._flashTimer > 0) {
      this._flashTimer -= deltaTime;
      if (this._flashTimer <= 0) {
        this._drawBoss(); // 恢复原始颜色
      }
    }

    // 颜色渐变特效
    this._updateColorGradient(deltaTime);

    // 移动
    this._handleMovement(deltaTime);

    // 射击
    this._handleFire(deltaTime);

    // 更新血条
    this._updateHpBar();

    // 超出屏幕底部则销毁（兜底）
    if (this.node.position.y < -GAME_CONFIG.DESIGN_HEIGHT / 2 - 100) {
      this.node.destroy();
    }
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
    return false;
  }

  // ==================== 移动 ====================

  private _handleMovement(deltaTime: number): void {
    const pos = this.node.position;

    if (this.bossId === BossId.BOSS_3) {
      // Boss 3：斜向移动，碰边界反弹
      pos.x += this.moveDirX * this.speed * deltaTime;
      pos.y += this.moveDirY * this.speed * deltaTime;

      // X 边界反弹
      if (pos.x >= this._moveRight) {
        pos.x = this._moveRight;
        this.moveDirX = -1;
      } else if (pos.x <= this._moveLeft) {
        pos.x = this._moveLeft;
        this.moveDirX = 1;
      }

      // Y 边界反弹（限制在上半区）
      if (pos.y >= this._moveTop) {
        pos.y = this._moveTop;
        this.moveDirY = -Math.abs(this.moveDirY);
      } else if (pos.y <= this._moveBottom) {
        pos.y = this._moveBottom;
        this.moveDirY = Math.abs(this.moveDirY);
      }
    } else {
      // Boss 1 / Boss 2：上半区水平移动，碰边界反弹
      pos.x += this.moveDirX * this.speed * deltaTime;

      if (pos.x >= this._moveRight) {
        pos.x = this._moveRight;
        this.moveDirX = -1;
      } else if (pos.x <= this._moveLeft) {
        pos.x = this._moveLeft;
        this.moveDirX = 1;
      }

      // Y 保持在上半区中间
      pos.y = (this._moveTop + this._moveBottom) / 2;
    }

    this.node.setPosition(pos);
  }

  // ==================== 射击 ====================

  private _handleFire(deltaTime: number): void {
    this._fireTimer += deltaTime;
    if (this._fireTimer < this.fireInterval) return;
    this._fireTimer = 0;

    switch (this.bossId) {
      case BossId.BOSS_1:
        this._fireParallel();
        break;
      case BossId.BOSS_2:
        this._fireFan();
        break;
      case BossId.BOSS_3:
        this._fireMixed();
        break;
    }
  }

  // Boss 1：平行多排子弹（全部向下）
  private _fireParallel(): void {
    if (!this.enemyBulletContainer) return;

    const rows = GAME_CONFIG.BOSS1_BULLET_ROWS;
    const perRow = GAME_CONFIG.BOSS1_BULLET_PER_ROW;
    const spacing = GAME_CONFIG.BOSS1_PARALLEL_SPACING;
    const pos = this.node.position;

    // 多排子弹，水平均匀排列
    const totalWidth = (perRow - 1) * spacing;
    const startX = pos.x - totalWidth / 2;
    const startY = pos.y - GAME_CONFIG.BOSS_SIZE.height / 2;

    for (let row = 0; row < rows; row++) {
      const rowY = startY - row * 16; // 每排间隔 16px
      for (let col = 0; col < perRow; col++) {
        const bulletNode = new Node('BossBullet');
        const bulletCtrl = bulletNode.addComponent(BulletController);
        bulletCtrl.init({
          speed: GAME_CONFIG.BOSS_BULLET_SPEED,
          direction: -1,
          color: GAME_CONFIG.BOSS_BULLET_COLOR,
          mode: BulletMode.STRAIGHT,
          power: 1,
        });
        bulletNode.setPosition(startX + col * spacing, rowY, 0);
        bulletNode.setParent(this.enemyBulletContainer);
      }
    }
  }

  // Boss 2：扇形散射子弹
  private _fireFan(): void {
    if (!this.enemyBulletContainer) return;

    const count = GAME_CONFIG.BOSS2_BULLET_COUNT;
    const angleDeg = GAME_CONFIG.BOSS2_FAN_ANGLE;
    const pos = this.node.position;
    const startY = pos.y - GAME_CONFIG.BOSS_SIZE.height / 2;

    const halfAngle = angleDeg / 2;

    for (let i = 0; i < count; i++) {
      // 从 -halfAngle 到 +halfAngle 均匀分布
      let angle: number;
      if (count === 1) {
        angle = 0;
      } else {
        angle = -halfAngle + (i / (count - 1)) * angleDeg;
      }

      const rad = (angle * Math.PI) / 180;
      const dx = Math.sin(rad);
      const dy = -Math.cos(rad); // 向下为主方向

      const bulletNode = new Node('BossBullet');
      const bulletCtrl = bulletNode.addComponent(BulletController);
      bulletCtrl.init({
        speed: GAME_CONFIG.BOSS_BULLET_SPEED,
        color: GAME_CONFIG.BOSS_BULLET_COLOR,
        mode: BulletMode.ANGLE,
        dx: dx,
        dy: dy,
        power: 1,
      });
      bulletNode.setPosition(pos.x, startY, 0);
      bulletNode.setParent(this.enemyBulletContainer);
    }
  }

  // Boss 3：平行子弹 + 散射反弹子弹
  private _fireMixed(): void {
    if (!this.enemyBulletContainer) return;

    const parallelCount = GAME_CONFIG.BOSS3_PARALLEL_COUNT;
    const scatterCount = GAME_CONFIG.BOSS3_SCATTER_COUNT;
    const scatterAngle = GAME_CONFIG.BOSS3_SCATTER_ANGLE;
    const pos = this.node.position;
    const startY = pos.y - GAME_CONFIG.BOSS_SIZE.height / 2;

    // 1) 平行子弹（水平排列，全部向下）
    const totalWidth = (parallelCount - 1) * 20;
    const startX = pos.x - totalWidth / 2;

    for (let i = 0; i < parallelCount; i++) {
      const bulletNode = new Node('BossBullet');
      const bulletCtrl = bulletNode.addComponent(BulletController);
      bulletCtrl.init({
        speed: GAME_CONFIG.BOSS_BULLET_SPEED,
        direction: -1,
        color: GAME_CONFIG.BOSS_BULLET_COLOR,
        mode: BulletMode.STRAIGHT,
        power: 1,
      });
      bulletNode.setPosition(startX + i * 20, startY, 0);
      bulletNode.setParent(this.enemyBulletContainer);
    }

    // 2) 散射反弹子弹
    const halfAngle = scatterAngle / 2;

    for (let i = 0; i < scatterCount; i++) {
      let angle: number;
      if (scatterCount === 1) {
        angle = 0;
      } else {
        angle = -halfAngle + (i / (scatterCount - 1)) * scatterAngle;
      }

      const rad = (angle * Math.PI) / 180;
      const dx = Math.sin(rad);
      const dy = -Math.cos(rad);

      const bulletNode = new Node('BossBounceBullet');
      const bulletCtrl = bulletNode.addComponent(BulletController);
      bulletCtrl.init({
        speed: GAME_CONFIG.BOSS_BULLET_SPEED * 0.8,
        color: GAME_CONFIG.BOSS_BOUNCE_BULLET_COLOR,
        mode: BulletMode.BOUNCE,
        dx: dx,
        dy: dy,
        maxBounces: 4,
        power: 1,
        width: 8,
        height: 8, // 略小的圆形子弹
      });
      bulletNode.setPosition(pos.x, startY, 0);
      bulletNode.setParent(this.enemyBulletContainer);
    }
  }

  // ==================== 绘制 ====================

  // 绘制 Boss 机体 —— Sprite 优先，Graphics 兜底
  private _drawBoss(): void {
    // 先用 Graphics（立即可见）
    this._bodyGraphics = this.node.addComponent(Graphics);
    this._redrawWithColor(0xcc, 0x44, 0xff); // 占位绘制，马上被 _drawBossFallback 覆盖
    this._drawBossFallback();

    // 尝试加载 Sprite（素材放入 assets/resources/textures/boss1.png / boss2.png / boss3.png）
    const texName = `textures/boss${this.bossId}`;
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
      console.log(`[Sprite] Boss${this.bossId} 图片加载成功`);
    });
  }

  // Graphics 兜底绘制 Boss
  private _drawBossFallback(): void {
    if (!this._bodyGraphics) return;
    this._bodyGraphics.clear();
    const w = GAME_CONFIG.BOSS_SIZE.width / 2;
    const h = GAME_CONFIG.BOSS_SIZE.height / 2;
    let colorHex: string;
    switch (this.bossId) {
      case BossId.BOSS_1: colorHex = '#cc44ff'; break;
      case BossId.BOSS_2: colorHex = '#dd3388'; break;
      case BossId.BOSS_3: colorHex = '#4444ff'; break;
    }
    const cr = parseInt(colorHex.slice(1, 3), 16);
    const cg = parseInt(colorHex.slice(3, 5), 16);
    const cb = parseInt(colorHex.slice(5, 7), 16);

    this._bodyGraphics.fillColor = new Color(cr, cg, cb, 255);
    this._bodyGraphics.moveTo(0, -h);
    this._bodyGraphics.lineTo(-w, -h * 0.3);
    this._bodyGraphics.lineTo(-w * 0.7, h * 0.5);
    this._bodyGraphics.lineTo(w * 0.7, h * 0.5);
    this._bodyGraphics.lineTo(w, -h * 0.3);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();

    this._bodyGraphics.fillColor = new Color(Math.min(255, cr + 40), Math.min(255, cg + 20), Math.min(255, cb + 40), 200);
    this._bodyGraphics.moveTo(0, -h * 0.6);
    this._bodyGraphics.lineTo(-w * 0.5, -h * 0.1);
    this._bodyGraphics.lineTo(-w * 0.3, h * 0.3);
    this._bodyGraphics.lineTo(w * 0.3, h * 0.3);
    this._bodyGraphics.lineTo(w * 0.5, -h * 0.1);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();

    const wingWidth = this.bossId === BossId.BOSS_1 ? w * 0.3 : w * 0.5;
    this._bodyGraphics.fillColor = new Color(cr, cg, cb, 200);
    this._bodyGraphics.moveTo(-w * 0.7, h * 0.2);
    this._bodyGraphics.lineTo(-w - wingWidth, h * 0.5);
    this._bodyGraphics.lineTo(-w * 0.5, -h * 0.1);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();
    this._bodyGraphics.moveTo(w * 0.7, h * 0.2);
    this._bodyGraphics.lineTo(w + wingWidth, h * 0.5);
    this._bodyGraphics.lineTo(w * 0.5, -h * 0.1);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();

    if (this.bossId === BossId.BOSS_3) {
      this._bodyGraphics.fillColor = new Color(255, 200, 50, 255);
      this._bodyGraphics.moveTo(0, h * 0.5);
      this._bodyGraphics.lineTo(-w * 0.2, h);
      this._bodyGraphics.lineTo(w * 0.2, h);
      this._bodyGraphics.close();
      this._bodyGraphics.fill();
    }
  }

  // 创建血条
  private _createHpBar(): void {
    // 血条绘制在 Boss 节点上的一个独立的 Graphics 子节点中
    // 但为了简单，直接在 Boss 的 Graphics 上绘制（在 update 中刷新）
  }

  // 更新血条绘制
  private _updateHpBar(): void {
    if (!this._bodyGraphics) return;

    const w = GAME_CONFIG.BOSS_SIZE.width / 2;
    const h = GAME_CONFIG.BOSS_SIZE.height / 2;
    const barWidth = w * 2;
    const barHeight = 8;
    const barY = h + 20; // 血条在 Boss 上方
    const barX = -w;
    const hpRatio = this.hp / this.maxHp;

    // 保存当前的绘制状态（通过重新绘制整个 Boss 来实现）
    // 简化方案：使用额外的 Graphics 组件
    // 这里我们在 _bodyGraphics 上追加血条
    // 注意：血条需要在机身绘制之后，在 update 中每帧刷新比较困难
    // 采用独立血条节点方案
  }

  // ==================== 颜色渐变 ====================

  private _updateColorGradient(deltaTime: number): void {
    if (this._flashTimer > 0) return;
    this._colorTime += deltaTime;

    // 每 0.1 秒更新一次
    if (Math.floor(this._colorTime * 10) === Math.floor((this._colorTime - deltaTime) * 10)) return;

    const pulse = Math.sin(this._colorTime * 2) * 0.15;
    let baseR: number, baseG: number, baseB: number;
    switch (this.bossId) {
      case BossId.BOSS_1: baseR = 0xcc; baseG = 0x44; baseB = 0xff; break;
      case BossId.BOSS_2: baseR = 0xdd; baseG = 0x33; baseB = 0x88; break;
      case BossId.BOSS_3: baseR = 0x44; baseG = 0x44; baseB = 0xff; break;
    }
    const r = Math.round(baseR + pulse * 60);
    const g = Math.round(baseG + pulse * 30);
    const b = Math.round(baseB - pulse * 40);

    // 如果有 Sprite，用 tint；否则用 Graphics 重绘
    const sprite = this.node.getComponent(Sprite);
    if (sprite && sprite.spriteFrame) {
      sprite.color = new Color(r, g, b, 255);
      // 血条仍需 Graphics 绘制
      if (this._bodyGraphics) {
        this._bodyGraphics.clear();
        this._drawHpBarOverlay();
      }
    } else if (this._bodyGraphics) {
      this._bodyGraphics.clear();
      this._redrawWithColor(r, g, b);
      this._drawHpBarOverlay();
    }
  }

  // 用指定颜色重绘 Boss
  private _redrawWithColor(r: number, g: number, b: number): void {
    if (!this._bodyGraphics) return;

    const w = GAME_CONFIG.BOSS_SIZE.width / 2;
    const h = GAME_CONFIG.BOSS_SIZE.height / 2;

    // 主体六边形
    this._bodyGraphics.fillColor = new Color(r, g, b, 255);
    this._bodyGraphics.moveTo(0, -h);
    this._bodyGraphics.lineTo(-w, -h * 0.3);
    this._bodyGraphics.lineTo(-w * 0.7, h * 0.5);
    this._bodyGraphics.lineTo(w * 0.7, h * 0.5);
    this._bodyGraphics.lineTo(w, -h * 0.3);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();

    // 内层高亮
    this._bodyGraphics.fillColor = new Color(
      Math.min(255, r + 40),
      Math.min(255, g + 20),
      Math.min(255, b + 40),
      200
    );
    this._bodyGraphics.moveTo(0, -h * 0.6);
    this._bodyGraphics.lineTo(-w * 0.5, -h * 0.1);
    this._bodyGraphics.lineTo(-w * 0.3, h * 0.3);
    this._bodyGraphics.lineTo(w * 0.3, h * 0.3);
    this._bodyGraphics.lineTo(w * 0.5, -h * 0.1);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();

    // 两侧翼
    const wingWidth = this.bossId === BossId.BOSS_1 ? w * 0.3 : w * 0.5;
    this._bodyGraphics.fillColor = new Color(r, g, b, 200);
    this._bodyGraphics.moveTo(-w * 0.7, h * 0.2);
    this._bodyGraphics.lineTo(-w - wingWidth, h * 0.5);
    this._bodyGraphics.lineTo(-w * 0.5, -h * 0.1);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();
    this._bodyGraphics.moveTo(w * 0.7, h * 0.2);
    this._bodyGraphics.lineTo(w + wingWidth, h * 0.5);
    this._bodyGraphics.lineTo(w * 0.5, -h * 0.1);
    this._bodyGraphics.close();
    this._bodyGraphics.fill();

    // Boss 3 装饰
    if (this.bossId === BossId.BOSS_3) {
      this._bodyGraphics.fillColor = new Color(255, 200, 50, 255);
      this._bodyGraphics.moveTo(0, h * 0.5);
      this._bodyGraphics.lineTo(-w * 0.2, h);
      this._bodyGraphics.lineTo(w * 0.2, h);
      this._bodyGraphics.close();
      this._bodyGraphics.fill();
    }
  }

  // 在 Boss 上方绘制血条
  private _drawHpBarOverlay(): void {
    if (!this._bodyGraphics) return;

    const w = GAME_CONFIG.BOSS_SIZE.width / 2;
    const h = GAME_CONFIG.BOSS_SIZE.height / 2;
    const barW = w * 2;
    const barH = 8;
    const barY = h + 20;
    const barX = -w;
    const hpRatio = Math.max(0, this.hp / this.maxHp);

    // 血条背景（深灰）
    this._bodyGraphics.fillColor = new Color(40, 40, 40, 200);
    this._bodyGraphics.rect(barX, barY, barW, barH);
    this._bodyGraphics.fill();

    // 血条填充（绿→黄→红，按血量比例）
    let fillR: number, fillG: number, fillB: number;
    if (hpRatio > 0.5) {
      // 绿到黄
      const t = (1 - hpRatio) * 2;
      fillR = Math.round(lerp(0, 255, t));
      fillG = 255;
      fillB = 0;
    } else {
      // 黄到红
      const t = (0.5 - hpRatio) * 2;
      fillR = 255;
      fillG = Math.round(lerp(255, 0, t));
      fillB = 0;
    }

    this._bodyGraphics.fillColor = new Color(fillR, fillG, fillB, 220);
    this._bodyGraphics.rect(barX, barY, barW * hpRatio, barH);
    this._bodyGraphics.fill();

    // 血条边框
    this._bodyGraphics.strokeColor = new Color(180, 180, 180, 200);
    this._bodyGraphics.lineWidth = 1;
    this._bodyGraphics.rect(barX, barY, barW, barH);
    this._bodyGraphics.stroke();
  }

  // ==================== 受伤闪烁 ====================

  private _flashEffect(): void {
    this._flashTimer = 0.1;

    // Sprite 模式 → tint 白色；Graphics 模式 → 白色重绘
    const sprite = this.node.getComponent(Sprite);
    if (sprite && sprite.spriteFrame) {
      sprite.color = new Color(255, 255, 255, 255);
    } else if (this._bodyGraphics) {
      this._bodyGraphics.clear();
      this._redrawWithColor(255, 255, 255);
      this._drawHpBarOverlay();
    }
  }

  // ==================== 死亡 ====================

  private _onDeath(): void {
    // Boss 爆炸音效
    AudioManager.instance?.playSFX('boss_explosion', 0.8);

    // 创建爆炸特效
    const pos = this.node.position.clone();
    const parent = this.node.parent;
    if (parent) {
      ExplosionEffect.spawnAt(parent, pos.x, pos.y);
    }

    // 通知 GameManager 处理分数、掉落等
    this.node.emit('boss-defeated', this.bossId, pos);

    // 销毁自身
    this.node.destroy();
  }

  // ==================== 包围盒 ====================

  getBoundingBox(): { x: number; y: number; w: number; h: number } {
    const pos = this.node.position;
    return {
      x: pos.x,
      y: pos.y,
      w: GAME_CONFIG.BOSS_SIZE.width * 0.7,
      h: GAME_CONFIG.BOSS_SIZE.height * 0.7,
    };
  }
}

// 线性插值
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}
