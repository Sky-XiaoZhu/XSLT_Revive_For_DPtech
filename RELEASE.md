## 迪普 XSLT 兼容助手 v0.3.10（预发布）

请下载 **DPtech-XSLT-v0.3.10.zip**，解压后按 [安装说明](https://github.com/Sky-XiaoZhu/XSLT_Revive_For_DPtech#安装到-edge) 修改 `manifest.json` 中的主机和端口，在 Edge 中加载解压缩的扩展。无需 Node.js。

- 在浏览器内转换 XML，支持同源子框架与延迟加载提示。
- 预加载同源资源，处理部分旧版主菜单重复跳转问题。
- 补充旧脚本的元素 ID 引用和垃圾回收调用兼容处理。

已知限制：部分列表页可能加载较慢。VLAN 和策略路由等页面的新修复尚未完成实机复测。不同固件可能需要调整模板路径。
