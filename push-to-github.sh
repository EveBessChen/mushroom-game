#!/bin/bash
# 一键推送「采蘑菇2.0」到 GitHub
# 用法：在终端运行此脚本，按提示输入 GitHub 用户名 + Personal Access Token

set -e
cd "$(dirname "$0")"

# 默认配置
GITHUB_USER="EveBessChen"
REPO_NAME="mushroom-game"
REPO_DESC="采蘑菇的小姑娘 · 关卡游戏 · HTML/Three.js"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  推送「采蘑菇2.0」到 GitHub"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "前置准备（在 GitHub 网页完成）："
echo "  1. 创建一个空仓库：https://github.com/new"
echo "     - Repository name: ${REPO_NAME}"
echo "     - 不要勾选 README / .gitignore / license"
echo "  2. 创建一个 Personal Access Token (classic)："
echo "     - 头像 → Settings → Developer settings →"
echo "       Personal access tokens → Tokens (classic)"
echo "     - 勾选 repo 权限 → Generate token → 复制"
echo ""
echo "现在请输入你的 GitHub Personal Access Token："
echo "（密码不会显示，输入完按回车）"
read -s TOKEN
echo ""

if [ -z "$TOKEN" ]; then
  echo "❌ Token 不能为空"
  exit 1
fi

# 检查远程仓库是否已存在
echo "🔍 检查远程仓库..."
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" \
  -H "Authorization: token ${TOKEN}" \
  "https://api.github.com/repos/${GITHUB_USER}/${REPO_NAME}")

if [ "$HTTP_CODE" = "404" ]; then
  echo "📦 仓库不存在，正在创建..."
  CREATE_RES=$(curl -s -X POST \
    -H "Authorization: token ${TOKEN}" \
    -H "Accept: application/vnd.github+json" \
    "https://api.github.com/user/repos" \
    -d "{\"name\":\"${REPO_NAME}\",\"description\":\"${REPO_DESC}\",\"private\":false}")
  if echo "$CREATE_RES" | grep -q '"full_name"'; then
    echo "✅ 仓库创建成功：https://github.com/${GITHUB_USER}/${REPO_NAME}"
  else
    echo "❌ 仓库创建失败：$CREATE_RES"
    exit 1
  fi
elif [ "$HTTP_CODE" = "200" ]; then
  echo "✅ 仓库已存在：https://github.com/${GITHUB_USER}/${REPO_NAME}"
else
  echo "❌ 无法访问仓库（HTTP $HTTP_CODE），请检查 token 是否有效、用户名是否正确"
  exit 1
fi

# 设置远程 + 推送
echo ""
echo "🚀 推送代码和标签..."
git remote remove origin 2>/dev/null || true
git remote add origin "https://${TOKEN}@github.com/${GITHUB_USER}/${REPO_NAME}.git"

# 推送代码
if git push -u origin main --tags 2>&1; then
  echo ""
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "🎉 推送成功！"
  echo ""
  echo "  📍 仓库地址：https://github.com/${GITHUB_USER}/${REPO_NAME}"
  echo "  🏷️  标签：采蘑菇2.0 / v2.0"
  echo ""
  echo "  在浏览器打开下面链接查看："
  echo "  https://github.com/${GITHUB_USER}/${REPO_NAME}"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
else
  echo ""
  echo "❌ 推送失败，请检查网络或 token 权限（需要 repo 权限）"
  exit 1
fi

# 清理 token（避免留在 git config 里）
git remote set-url origin "https://github.com/${GITHUB_USER}/${REPO_NAME}.git"
echo ""
echo "🔒 已清理远程 URL 中的 token，下次推送时需重新认证"