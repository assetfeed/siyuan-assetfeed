# AssetFeed AI 文本检测

使用 AssetFeed AI 检测器检查所选文本；没有选中文本时检查当前文档。对话框会显示 AI 撰写占比和被检测器标记的片段。仅支持英文。

## 使用方法

1. 在 [assetfeed.com/api-keys](https://assetfeed.com/api-keys) 创建 API 密钥，并粘贴到插件设置中。
2. 选中一段文本，或把光标放在文档中，然后在命令面板中运行 **检查是否为 AI 文本**。块菜单和编辑器右键菜单中也有同一项。
3. 对话框会显示 AI 撰写占比、判断、已检查的单词数和被标记的片段。

检测器只读取英文文本，至少需要 50 个单词。如果文本太短或明显不是英文，插件会在发送之前提示你。结果是概率估计，不能作为证明。

没有 API 密钥时，也可以把文本粘贴到浏览器中的免费检测：[assetfeed.com/ai-content-detector](https://assetfeed.com/ai-content-detector)。

## 网络使用与隐私

- 你检查的文本会发送到 `https://api.assetfeed.com/api/v1/ai-detector/checks`。运行命令之前不会发送任何内容，也不会向其他地址发送任何内容。
- 需要 API 密钥。密钥以明文保存在工作空间中本插件的数据文件里，并作为 Bearer 令牌随每次检测发送。插件不会记录它。
- 使用 API 密钥进行的检测不会被保存，也不会用于训练，详见[推理数据政策](https://assetfeed.com/inference-data-policy)。
- 每次检测会消耗额度。无法评分的文本（例如太短或不是英文）不会扣除额度。免费方案每月有 100 个额度。参见 [assetfeed.com/pricing](https://assetfeed.com/pricing)。

## 安装

打开 设置，进入 集市，选择 插件，搜索 “AssetFeed AI 文本检测”。手动安装时，把发布页中的 `package.zip` 解压到 `<工作空间>/data/plugins/siyuan-assetfeed/`。

## 开发

`npm install`、`npm run build`（生成 `package.zip`）、`npm test`。

## 许可证

MIT。由 [AssetFeed](https://assetfeed.com) 制作。
