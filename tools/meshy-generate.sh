#!/bin/bash
# ============================================================
# Meshy 文生3D 任务提交脚本 ——《采蘑菇的小姑娘》
# 在【你自己的终端】执行：bash tools/meshy-generate.sh
# 前提：项目根目录有 api-vault.env（含 MESHY_API_KEY=...）
# ============================================================
cd "$(dirname "$0")/.." || exit 1
source api-vault.env
mkdir -p assets/models

echo "=== 任务 1：背竹篓的小姑娘（主角） ==="
RESP1=$(curl -s https://api.meshy.ai/openapi/v2/text-to-3d \
  -X POST \
  -H "Authorization: Bearer ${MESHY_API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"mode": "preview", "prompt": "a cute stylized low-poly 3D cartoon little girl character, big eyes, warm smile, wearing a woven bamboo basket backpack (wicker creel) on her back, mushroom-picking country outfit, warm pastoral colors, full body, standing pose, game-ready character asset", "model_type": "lowpoly", "target_formats": ["glb"]}')
echo "$RESP1"
TASK1=$(echo "$RESP1" | python3 -c "import sys,json;print(json.load(sys.stdin).get('result',''))" 2>/dev/null)
echo "任务1 ID: $TASK1"

echo ""
echo "=== 任务 2：场景地形 + 起点 + 小木屋 ==="
RESP2=$(curl -s https://api.meshy.ai/openapi/v2/text-to-3d \
  -X POST \
  -H "Authorization: Bearer ${MESHY_API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"mode": "preview", "prompt": "a cute stylized low-poly 3D cartoon forest scene diorama with varied terrain: gentle green hills, a small stream, and a flat meadow area, a winding dirt path starting from a wooden signpost marked as start point, ending at a cozy small wooden cabin (grandma cottage) with a chimney, warm green and brown pastoral colors, game environment asset", "model_type": "lowpoly", "target_formats": ["glb"]}')
echo "$RESP2"
TASK2=$(echo "$RESP2" | python3 -c "import sys,json;print(json.load(sys.stdin).get('result',''))" 2>/dev/null)
echo "任务2 ID: $TASK2"

echo ""
echo "============================================================"
echo "已提交两个任务。等待 1~3 分钟后，用下面命令查询状态："
echo ""
echo "  curl -s https://api.meshy.ai/openapi/v2/text-to-3d/$TASK1 -H \"Authorization: Bearer \${MESHY_API_KEY}\""
echo "  curl -s https://api.meshy.ai/openapi/v2/text-to-3d/$TASK2 -H \"Authorization: Bearer \${MESHY_API_KEY}\""
echo ""
echo "当 status 为 SUCCEEDED 时，用返回 JSON 里 model_urls.glb 的链接下载："
echo ""
echo "  curl -L \"<任务1的glb链接>\" -o assets/models/girl-with-basket.glb"
echo "  curl -L \"<任务2的glb链接>\" -o assets/models/forest-scene.glb"
echo "============================================================"
