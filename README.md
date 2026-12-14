# XSLT Revive for DPtech · 迪普 XSLT 兼容助手

Unofficial browser extension for restoring XSLT compatibility with DPtech network device web management interfaces.

当 Edge 打开迪普管理页面只显示 XML 或提示不支持 XSLT 时，这个非官方扩展会读取设备返回的 XML 和同源样式表，在浏览器里转换成可交互的页面。适用于通过 HTTPS 访问的设备，包含主页面和同源子框架。

**[下载预编译扩展](https://github.com/Sky-XiaoZhu/XSLT_Revive_For_DPtech/releases)** · [反馈问题](https://github.com/Sky-XiaoZhu/XSLT_Revive_For_DPtech/issues)

## 安装到 Edge

1. 从 Release 的 **Assets** 下载 `DPtech-XSLT-v0.3.10.zip`，解压到固定目录。无需安装 Node.js。GitHub 自动生成的 `Source code` 是源码，需要构建。
2. 打开解压目录中的 `manifest.json`，编辑 `matches` 和 `include_globs`。示例地址不会匹配真实设备。
3. 在 Edge 地址栏输入 `edge://extensions`，开启“开发人员模式”，点击“加载解压缩的扩展”，选择包含 `manifest.json` 的目录。
4. 刷新设备主页面，登录后切换到一个只读菜单，确认右侧内容更新。修改地址后，在扩展管理页重新加载扩展，再刷新设备页。

例如，管理地址是 `https://fw.example.org:8443/`，将下面两行替换到清单的 `content_scripts[0]` 中，保留其他字段：

```json
"matches": ["https://fw.example.org/*"],
"include_globs": ["https://fw.example.org:8443/*"]
```

`matches` 只写主机，不带端口。`include_globs` 限定实际端口；默认 HTTPS 端口 443 时省略 `:443`。保留结尾的 `/*`。请只填写自己信任的设备地址，扩展会在页面主环境中执行设备模板里的脚本。

## 兼容范围

- 在本地转换 XML，按原顺序执行页面脚本。加载时遮住原始 XML，转换超过 160 毫秒显示转圈。
- 并行加载同源子模板，预加载静态脚本，防止部分旧版菜单在转换期间反复刷新。
- 兼容部分旧脚本对元素 ID 的直接引用和 `CollectGarbage()` 调用。

当前为预发布版。已在 Edge 上进行过菜单打开测试，未验证所有固件和配置提交操作。VLAN、策略路由等页面的脚本兼容修复仍需实机复测。应用、安全策略和会话数限制等页面曾出现加载较慢的情况。

| 现象 | 建议 |
| --- | --- |
| 仍显示 XML | 检查地址、端口、扩展是否重新加载，以及是否有其他 XSLT 扩展同时处理该站点。 |
| 页面能打开但控件空白 | 记录菜单路径、固件版本和控制台第一条错误。 |
| 返回登录页 | 检查会话是否过期。设备明确返回 `Time Out!` 并要求跳转到根目录时，扩展会回到登录入口。 |

反馈时请隐去真实管理地址、账号、Cookie、设备配置和业务数据。停用或移除扩展后刷新即可恢复原状。

## 源码构建与多设备配置

开发环境：Node.js 24 和 npm。仓库根目录的 `manifest.json` 是构建模板，加载到浏览器的是生成的 `extension/` 目录。

```sh
npm ci --ignore-scripts
node build.cjs
node --check extension/dptech.js
```

没有本地配置时生成与 Release 相同的示例包。多台设备或不同模板路径请将 `devices.example.json` 复制为 `devices.local.json`，每个管理地址一条记录，修改后重新构建。构建会覆盖 `extension/` 里的手工修改。

| 字段 | 说明 |
| --- | --- |
| `origin` | HTTPS 地址，含非默认端口，不带末尾斜杠，每台设备唯一 |
| `stylesheetRoots` | 同源样式表目录，首尾都带 `/` |
| `main` | 主框架模板，启用旧菜单重复刷新保护 |
| `result` | 返回结果模板，用于识别会话超时 |
| `console` | 主框架中需要延迟加载的控制台路径 |

本地配置和生成目录已加入 `.gitignore`。**不要公开上传使用本地配置构建的扩展**，生成文件中含有设备地址。

## 许可

项目采用 [Apache-2.0](LICENSE)。构建时对 [xslt-polyfill](https://www.npmjs.com/package/xslt-polyfill) 1.0.39 添加了脚本和资源加载适配，安装包保留其 BSD-3-Clause 许可证。本项目与迪普官方无隶属关系。
