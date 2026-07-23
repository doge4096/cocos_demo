// 玩家控制器
// 处理玩家输入、移动、动画等

import { _decorator, Component, Vec3, input, Input, KeyCode } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('PlayerController')
export class PlayerController extends Component {
  @property
  moveSpeed: number = 200;

  private _direction: Vec3 = new Vec3();

  onLoad() {
    // 注册输入事件
    console.log('PlayerController 加载完成');
  }

  update(deltaTime: number) {
    // 移动逻辑
  }
}
