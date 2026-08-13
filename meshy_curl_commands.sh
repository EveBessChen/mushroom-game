# 以下命令请在【你自己的终端】执行（WorkBuddy 沙箱无法直连 api.meshy.ai）
source api-vault.env
# 1) 提交任务
curl https://api.meshy.ai/openapi/v2/text-to-3d \
  -X POST \
  -H "Authorization: Bearer ${MESHY_API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"mode": "preview", "prompt": "a cute stylized low-poly 3D cartoon little girl character, big eyes, warm smile, wearing a woven bamboo basket backpack (wicker creel) on her back, mushroom-picking country outfit, warm pastoral colors, full body, standing pose, game-ready character asset", "model_type": "lowpoly", "target_formats": ["glb"]}'
# 2) 查询任务状态（把 <任务ID> 换成第 1 步返回的 result）
curl https://api.meshy.ai/openapi/v2/text-to-3d/<任务ID> \
  -H "Authorization: Bearer ${MESHY_API_KEY}"
# 3) 当 status 为 SUCCEEDED 时，下载 GLB:
#    curl -L "<model_urls.glb>" -o model.glb
