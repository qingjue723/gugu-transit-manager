# 咕咕助手 - 中转管理

给 SillyTavern 用的前端扩展。

它会把你已经保存在酒馆里的 API 配置整理成一个更紧凑的中转站面板，方便你集中查看剩余、已使用、24 小时变化、模型和常用入口。

仓库地址：

- 前端扩展 GitHub：`https://github.com/canaan723/gugu-transit-manager`
- 前端扩展 Gitee：`https://gitee.com/canaan723/gugu-transit-manager`
- 后端插件 GitHub：`https://github.com/canaan723/gugu-transit-manager-plugin`
- 后端插件 Gitee：`https://gitee.com/canaan723/gugu-transit-manager-plugin`
- 文档：`https://blog.qjyg.de`

## 它能做什么

- 自动读取你已经保存在 SillyTavern 里的 API 配置
- 在首页集中显示正在使用、剩余、已使用、24 小时变化
- 一键刷新余额、模型和统计
- 一键切换到某个 API 配置
- 打开站点主页、福利站、模型状态页、发布页
- 给站点加分组、备注、置顶
- 查看最近请求和统计信息

## 安装前先知道

这个仓库只是前端扩展，负责界面。

很多中转站的余额、模型、自动识别功能，还需要配套的后端插件一起工作。因为有些站点会遇到这些问题：

- 浏览器跨域限制
- 余额接口不能直接从前端访问
- 需要读取你保存在酒馆里的密钥

如果你发现面板能打开，但查不到余额、拉不到模型、自动识别不稳定，通常不是前端坏了，而是还没有装好后端插件。

后端插件仓库：

```text
https://github.com/canaan723/gugu-transit-manager-plugin
```

中国大陆网络也可以使用：

```text
https://gitee.com/canaan723/gugu-transit-manager-plugin
```

## 安装前端扩展

### 方式一：仓库地址安装

在 SillyTavern 的第三方扩展安装界面填写：

```text
https://github.com/canaan723/gugu-transit-manager
```

中国大陆网络如果 GitHub 不稳定，也可以填写：

```text
https://gitee.com/canaan723/gugu-transit-manager
```

安装完成后，刷新页面或重启 SillyTavern。

### 方式二：手动安装

把这个仓库的内容直接放到 SillyTavern 的第三方扩展目录里。

常见有两种位置：

```text
当前用户安装：SillyTavern/data/<你的用户目录>/extensions/third-party/gugu-transit-manager
全局安装：SillyTavern/public/scripts/extensions/third-party/gugu-transit-manager
```

说明：

- 不要在外面再套一层 `gugu-transit-manager-main` 之类的目录
- 目标目录里应该直接能看到 `manifest.json`、`index.js` 这些文件

安装完成后，刷新页面或重启 SillyTavern。

## 推荐安装顺序

1. 先安装后端插件 `gugu-transit-manager-plugin`
2. 再安装前端扩展 `gugu-transit-manager`
3. 重启 SillyTavern
4. 刷新浏览器页面
5. 打开“咕咕助手 - 中转管理”的关于页检查前后端状态

这样最不容易出现“界面能开，但刷新失败”的情况。

## 怎么确认前端装好了

满足下面这些情况，通常就说明前端扩展已经安装成功：

- 扩展列表里能看到“咕咕助手 - 中转管理”
- 可以打开面板
- 关于页里能看到前端扩展状态
- 点击按钮不会立刻报错

如果扩展列表里能看到，但打不开，优先检查是不是目录层级放错了。

## 怎么用

1. 先在 SillyTavern 自带的 API 配置页里保存你的中转站配置
2. 打开扩展面板“咕咕助手 - 中转管理”
3. 首页会自动列出已经识别到的站点
4. 点刷新，可以获取余额、模型和统计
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

有些站点可以直接识别，有些需要你补充站点令牌或用户 ID；还有一些站点如果没有后端插件，就基本无法稳定刷新。

### 为什么首页没有站点

因为这个扩展默认读取的是你已经保存在 SillyTavern 里的 API 配置。

如果原生配置页里还没有保存，中转管理里也不会自动出现。

### 为什么数据和站点网页上看到的不一样

不同站点返回的字段口径可能不同。

有的显示账户余额，有的显示剩余额度，有的显示折算值。扩展会尽量按站点规则处理，但最终还是以站点自身接口返回为准。

### 为什么前端装好了还是刷新失败

优先检查这几项：

- 后端插件有没有安装
- 后端插件有没有启用
- 酒馆有没有重启
- 站点是不是需要额外填写站点令牌或用户 ID

## 许可证

本项目采用 `AGPL-3.0-or-later`。

完整内容见仓库根目录的 `LICENSE`。
