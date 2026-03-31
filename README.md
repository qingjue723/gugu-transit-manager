# 咕咕助手 - 中转管理

给 SillyTavern 用的中转站管理扩展。

它会把你已经保存在酒馆里的 API 配置整理成更好用的中转站面板，让你在窄栏里也能快速查看和操作。

仓库地址：

- `https://github.com/canaan723/gugu-transit-manager`
- 配套插件：`https://github.com/canaan723/gugu-transit-manager-plugin`
- 文档：`https://blog.qjyg.de`

## 主要功能

- 自动读取已保存的 API 配置
- 首页紧凑显示正在使用、剩余、已使用、24 小时变化
- 支持一键刷新余额和模型
- 支持一键切换到某个配置
- 支持打开站点主页、福利站、模型状态页、发布页
- 支持置顶、分组、备注
- 支持最近请求记录和简单统计

## 安装

### 方式一：GitHub 地址安装

在 SillyTavern 的第三方扩展安装界面填写：

```text
https://github.com/canaan723/gugu-transit-manager
```

安装完成后，重载或重启 SillyTavern。

### 方式二：手动安装

把本仓库内容放到 SillyTavern 的第三方扩展目录后，重载或重启 SillyTavern。

常见目录示例：

```text
SillyTavern/data/default-user/extensions/third-party/gugu-transit-manager
```

如果你是通过 GitHub 地址安装，只要仓库结构正确，也可以直接在 SillyTavern 里安装。

## 很重要

这个扩展想要完整工作，通常还需要配套服务 `gugu-transit-manager-plugin`。

原因很简单：

- 很多站点不允许浏览器直接查余额
- 很多模型接口有跨域限制
- 有些站点需要读取你保存在 SillyTavern 里的密钥

所以如果你发现界面能打开，但余额、模型、自动识别不稳定，优先确认配套服务是否已经安装并连接成功。

配套插件仓库：

```text
https://github.com/canaan723/gugu-transit-manager-plugin
```

## 怎么用

1. 先在 SillyTavern 自带的 API 配置页里保存你的中转站配置。
2. 打开扩展面板“咕咕助手 - 中转管理”。
3. 首页会自动列出已经识别到的站点。
4. 点刷新，可以获取余额、模型和统计。
5. 点某个站点进入详情页，可以补充：

- 请求地址
- 站点令牌
- 用户 ID
- 站点主页
- 福利站
- 模型状态页
- 发布页

未填写的可选入口不会影响基础使用。

## 常见问题

### 为什么有的站点可以查，有的站点不行

不同站点的接口规则不一样。  
有些能直接识别，有些需要你补充站点令牌或用户 ID。

### 为什么首页没有站点

因为这个扩展默认读取的是你已经保存在 SillyTavern 里的 API 配置。  
如果原生配置页里还没有保存，中转管理里也不会自动出现。

### 为什么数据和站点网页上看到的不一样

不同站点返回的字段口径可能不同。  
有的显示账户余额，有的显示剩余额度，有的显示折算值。扩展会尽量按站点规则处理，但最终还是以站点自身接口返回为准。

## 许可证

本项目采用 `AGPL-3.0-or-later`。  
完整内容见仓库根目录的 `LICENSE`。
