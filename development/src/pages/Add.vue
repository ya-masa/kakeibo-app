
<template>
  <Input
    mode="add"
    :reconciliationData="reconciliationData"
    @submit="addItem"
  />
</template>

<script setup>
import Input from "@/pages/Input.vue"
import { onMounted, ref } from "vue"
import { GAS_URL } from "@/constants/index.js"
import loadingStore from "@/stores/loadingStore"
import { useRouter } from "vue-router"

const router = useRouter()

const reconciliationData = ref(null)

onMounted(() => {
  const saved = sessionStorage.getItem("reconciliationData")

  if (saved) {
    try {
      reconciliationData.value = JSON.parse(saved)
    } catch (e) {
      console.error("照合データの読み込みに失敗:", e)
      sessionStorage.removeItem("reconciliationData")
    }
  }

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      setTimeout(() => {
        loadingStore.globalLoading.value = false
      }, 250)
    })
  })
})

const addItem = async (formData) => {
  loadingStore.globalLoading.value = true

  // 画面側の処理時間計測開始
  const startTime = performance.now()

  try {
    const dateOnly = String(formData.date).split("T")[0]

    let k1
    let k2

    if (formData.type === "income") {
      k1 = formData.kingaku1
      k2 = -formData.kingaku1
    } else if (formData.type === "expense") {
      k1 = -formData.kingaku1
      k2 = formData.kingaku1
    } else {
      k1 = formData.kingaku1
      k2 = formData.kingaku2
    }

    const payload = new URLSearchParams()
    payload.append("mode", "add")
    payload.append("type", formData.type)
    payload.append("date", dateOnly)
    payload.append("kamoku1", formData.kamoku1)
    payload.append("kamoku2", formData.kamoku2)
    payload.append("kingaku1", k1)
    payload.append("kingaku2", k2)
    payload.append("naiyo", formData.naiyo)
    payload.append("aite", formData.aite)
    payload.append("kakunin", formData.kakunin)

    if (formData.statementId) {
      payload.append("statementId", formData.statementId)
      payload.append(
        "accountCode",
        String(formData.accountCode || "")
      )
    }

    const res = await fetch(GAS_URL, {
      method: "POST",
      body: payload
    })

    const result = await res.json()

    // 画面側の経過時間
    const elapsed = ((performance.now() - startTime) / 1000).toFixed(2)

    if (!res.ok || result.status === "error" || result.success === false) {
      throw new Error(result.message || result.error || "登録に失敗しました")
    }

    // 計測結果を表示
    let message = `登録しました\n画面側の経過時間：${elapsed}秒`

    if (result.serverTimeMs !== undefined) {
      message += `\nGAS処理時間：${(result.serverTimeMs / 1000).toFixed(2)}秒`
    }

    if (result.timings) {
      message += "\n\n【GAS処理内訳】"

      Object.entries(result.timings).forEach(([label, ms]) => {
        message += `\n${label}：${(ms / 1000).toFixed(2)}秒`
      })
    }

    alert(message)

    const jump = reconciliationData.value?.jump

    sessionStorage.removeItem("reconciliationData")

    router.push(
      jump === "reconciliation"
        ? "/reconciliation"
        : "/list"
    )

  } catch (e) {
    alert("追加に失敗しました: " + e.message)
  } finally {
    loadingStore.globalLoading.value = false
  }
}
</script>


