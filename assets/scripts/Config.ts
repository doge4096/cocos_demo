// 配置常量
// 游戏中使用的全局配置

export const GAME_CONFIG = {
  // 画布尺寸
  DESIGN_WIDTH: 960,
  DESIGN_HEIGHT: 640,

  // ==================== 玩家配置 ====================
  PLAYER_SPEED: 300,                          // 玩家移动速度（像素/秒）
  PLAYER_SIZE: { width: 48, height: 48 },      // 玩家飞机尺寸
  PLAYER_COLOR: '#4488ff',                     // 玩家颜色（蓝色）
  PLAYER_INITIAL_Y: -250,                      // 玩家初始 Y 坐标

  // ==================== 玩家子弹配置 ====================
  BULLET_SPEED_BASE: 400,                      // 初始子弹速度
  BULLET_SPEED_MAX: 900,                       // 最大子弹速度
  BULLET_SPEED_INCREASE: 10,                   // 每秒增加的速度
  BULLET_SIZE: { width: 6, height: 16 },        // 子弹基础尺寸
  BULLET_COLOR: '#ffcc00',                     // 子弹颜色（金色）
  FIRE_INTERVAL_BASE: 0.2,                     // 基础射击间隔（秒）

  // ==================== 敌机配置 ====================
  ENEMY_SPEED_BASE: 120,                       // 初始敌机速度
  ENEMY_SPEED_MAX: 350,                        // 最大敌机速度
  ENEMY_SPEED_INCREASE: 4,                     // 每秒增加的速度
  ENEMY_SIZE: { width: 40, height: 40 },        // 敌机尺寸
  ENEMY_COLOR: '#ff4444',                      // 敌机颜色（红色）
  ENEMY_SPAWN_Y: 350,                          // 敌机生成 Y 坐标（屏幕顶部外）
  ENEMY_SPAWN_X_RANGE: 420,                    // 敌机生成 X 范围 [-420, 420]

  // 敌机生成间隔（难度递增相关）
  ENEMY_SPAWN_INTERVAL_BASE: 2.0,              // 初始生成间隔（秒）
  ENEMY_SPAWN_INTERVAL_MIN: 0.25,              // 最小生成间隔（秒）
  ENEMY_SPAWN_INTERVAL_DECREASE: 0.04,         // 每秒减少的间隔

  // ==================== 敌机子弹配置 ====================
  ENEMY_BULLET_SPEED: 250,                     // 敌机子弹速度
  ENEMY_BULLET_COLOR: '#ff6644',               // 敌机子弹颜色（橙红）
  ENEMY_FIRE_INTERVAL_BASE: 2.0,               // 敌机基础射击间隔（秒）
  ENEMY_FIRE_INTERVAL_MIN: 0.5,                // 敌机最小射击间隔（秒）
  ENEMY_FIRE_INTERVAL_DECREASE: 0.03,          // 每秒减少的射击间隔

  // ==================== 道具配置 ====================
  POWERUP_SIZE: { width: 24, height: 24 },      // 道具尺寸
  POWERUP_FALL_SPEED: 80,                       // 道具下落速度
  POWERUP_SPAWN_MIN: 8,                         // 道具最小生成间隔（秒）
  POWERUP_SPAWN_MAX: 18,                        // 道具最大生成间隔（秒）
  POWERUP_LIFETIME: 10,                         // 道具存在时间（秒）

  // 蓝色道具 —— 提升射速
  BLUE_POWERUP_COLOR: '#44aaff',               // 蓝色道具颜色
  BLUE_POWERUP_MAX_STACKS: 3,                   // 最多叠加 3 次
  BLUE_POWERUP_INTERVAL_REDUCTION: 0.25,        // 每次减少 25% 射击间隔

  // 红色道具 —— 增大子弹
  RED_POWERUP_COLOR: '#ff5555',                // 红色道具颜色
  RED_POWERUP_MAX_STACKS: 2,                    // 最多叠加 2 次
  RED_POWERUP_SIZE_INCREASE: 0.5,               // 每次增加 50% 子弹尺寸
};
