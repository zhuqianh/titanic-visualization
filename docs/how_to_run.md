# 项目运行说明

页面使用 ES Modules 和 `fetch` 读取 JSON，因此不能直接双击 `index.html`。
在项目根目录启动任意静态 HTTP 服务即可。

## Python

```powershell
python -m http.server 4173 --bind 127.0.0.1
```

然后访问：

```text
http://127.0.0.1:4173/
```

## VS Code

在 VS Code 中打开 `D:\code\titanic_vis\titanic-visualization`，使用集成终端运行上面的命令。
如果端口被占用，把 `4173` 改成其他端口。

## 数据更新

原始数据更新后，在项目根目录运行：

```powershell
python analysis/preprocess_titanic.py --output-dir .
```

脚本会重新生成清洗明细、前端数据、分组统计、字段目录和质量检查。
