// 敌机控制器
// 处理敌机移动、自动射击、出界销毁

import { _decorator, Component, Node, Graphics, Color } from 'cc';
import { GAME_CONFIG } from './Config';
import { BulletController } from './BulletController';
import { GameManager } from './GameManager';
const { ccclass } = _decorator;

@ccclass('EnemyController')
export class EnemyController extends Component {
  // 移动速度（由 GameManager 设置）
  speed: number = GAME_CONFIG.ENEMY_SPEED_BASE;

  // 射击间隔（由 GameManager 设置，随时间缩短）
  fireInterval: number = GAME_CONFIG.ENEMY_FIRE_INTERVAL_BASE;

  // 敌机子弹容器（由 GameManager 设置）
  enemyBulletContainer: Node | null = null;

  // 私有状态
  private _fireTimer: number = 0;

  onLoad() {
    this._drawEnemyPlane();
  }

  update(deltaTime: number) {
    // 暂停时跳过游戏逻辑
    if (GameManager.instance?.isPaused) return;

    // 向下移动
    const pos = this.node.position;
    pos.y -= this.speed * deltaTime;
    this.node.setPosition(pos);

    // 超出屏幕底部则销毁
    if (pos.y < -GAME_CONFIG.DESIGN_HEIGHT / 2 - GAME_CONFIG.ENEMY_SIZE.height) {
      this.node.destroy();
      return;
    }

    // 进入屏幕后开始射击
    if (pos.y < GAME_CONFIG.DESIGN_HEIGHT / 2) {
      this._handleFire(deltaTime);
    }
  }

  // 敌机射击逻辑
  private _handleFire(deltaTime: number): void {
    this._fireTimer += deltaTime;
    if (this._fireTimer >= this.fireInterval) {
      this._fireTimer = 0;
      this._fireBullet();
    }
  }

  // 发射敌机子弹（向下）
  private _fireBullet(): void {
    if (!this.enemyBulletContainer) return;

    const bulletNode = new Node('EnemyBullet');
    const bulletCtrl = bulletNode.addComponent(BulletController);
    bulletCtrl.init({
      speed: GAME_CONFIG.ENEMY_BULLET_SPEED,
      direction: -1, // 向下
      color: GAME_CONFIG.ENEMY_BULLET_COLOR,
    });

    // 子弹从敌机下方发出
    const pos = this.node.position.clone();
    bulletNode.setPosition(pos.x, pos.y - GAME_CONFIG.ENEMY_SIZE.height / 2, 0);
    bulletNode.setParent(this.enemyBulletContainer);
  }

  // 绘制敌机形状（倒三角 + 尾翼）
  private _drawEnemyPlane(): void {
    const graphics = this.node.addComponent(Graphics);
    const w = GAME_CONFIG.ENEMY_SIZE.width / 2;
    const h = GAME_CONFIG.ENEMY_SIZE.height / 2;

    // 机身主体（三角形指向下方）
    const cr = parseInt(GAME_CONFIG.ENEMY_COLOR.slice(1, 3), 16);
    const cg = parseInt(GAME_CONFIG.ENEMY_COLOR.slice(3, 5), 16);
    const cb = parseInt(GAME_CONFIG.ENEMY_COLOR.slice(5, 7), 16);
    graphics.fillColor = new Color(cr, cg, cb, 255);
    graphics.moveTo(0, -h);
    graphics.lineTo(-w * 0.8, h);
    graphics.lineTo(w * 0.8, h);
    graphics.close();
    graphics.fill();

    // 尾翼
    graphics.fillColor = new Color(255, 200, 200, 255);
    graphics.moveTo(-w * 0.3, h * 0.6);
    graphics.lineTo(-w * 0.7, h);
    graphics.lineTo(0, h * 0.5);
    graphics.close();
    graphics.fill();

    graphics.moveTo(w * 0.3, h * 0.6);
    graphics.lineTo(w * 0.7, h);
    graphics.lineTo(0, h * 0.5);
    graphics.close();
    graphics.fill();
  }

  // 获取敌机包围盒（用于碰撞检测）
  getBoundingBox(): { x: number; y: number; w: number; h: number } {
    const pos = this.node.position;
    return {
      x: pos.x,
      y: pos.y,
      w: GAME_CONFIG.ENEMY_SIZE.width * 0.7,
      h: GAME_CONFIG.ENEMY_SIZE.height * 0.7,
    };
  }
}
