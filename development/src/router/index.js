import { createRouter, createWebHashHistory } from "vue-router"
import { globalLoading } from '@/stores/loadingStore'

import Reconciliation from "@/pages/Reconciliation.vue"
import List from "@/pages/List.vue"
import Add from "@/pages/Add.vue"
import Edit from "@/pages/Edit.vue"
import Setting from "@/pages/Setting.vue"
import Home from "@/pages/Home.vue"
import Kamoku from "@/components/SettingsUnifiedTabs.vue"
import shops from "@/components/SettingShops.vue"
import monthly from "@/components/SettingMonthly.vue"
import BalanceConfirm from "@/pages/BalanceConfirm.vue"
import AssetManagement from "@/pages/AssetManagement.vue"

const routes = [

  // ★ 検索画面
  { path: "/reconciliation", name: "reconciliation", component: Reconciliation },

  // ★ 検索画面
  { path: "/list", name: "list", component: List },

  // ★ 追加画面
  { path: "/add", name: "add", component: Add },

  // ★ 修正画面
  { path: "/edit", name: "edit", component: Edit },

  // ★ 設定画面
  { path: "/setting", name: "setting", component: Setting },

  // 科目設定画面
  { path: "/setting/kamoku", name: "kamoku", component: Kamoku },

  // お店設定画面
  { path: "/setting/shops", name: "shops", component: shops },
  
  // 定期収支設定画面
  { path: "/setting/monthly", name: "monthly", component: monthly },
  
  // ★ ホーム画面
  { path: "/home", name: "home", component: Home },

  // 残高確定画面
  { path: "/balance-confirm", name: "balanceConfirm", component: BalanceConfirm },

  // 資産管理画面
  { path: "/assets", name: "assets", component: AssetManagement },
  
  // ★ 初期ページ
  { path: "/", name: "homeadd", component: Add }

]

const router = createRouter({
  history: createWebHashHistory('/kakeibo-app/test/'),
  routes
})

router.beforeEach((to, from) => {
  globalLoading.value = true
  return true
})

router.afterEach(() => {
  globalLoading.value = false
})
export default router