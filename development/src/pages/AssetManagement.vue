<script setup>
import { computed, onMounted, ref } from 'vue'
import { GAS_URL } from '@/constants'

const assets = ref([])
const loading = ref(false)
const saving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const ownerFilter = ref('すべて')
const showForm = ref(false)
const showValuation = ref(false)
const editingId = ref('')

const emptyAsset = () => ({
  assetName: '', assetClass: '現金・預金', detailClass: '普通預金', owner: '雅ちゃん',
  source: '給与・貯蓄', institution: '', accountType: '', currency: 'JPY',
  acquisitionDate: '', managementStartDate: '', status: '保有中', note: '',
  initialValue: ''
})
const form = ref(emptyAsset())
const valuationForm = ref({ assetId: '', valuationDate: new Date().toISOString().slice(0, 10), valueJpy: '', currency: 'JPY', foreignValue: '', fxRate: '', quantity: '', unitPrice: '', costBasis: '', source: '手入力' })

const filteredAssets = computed(() => ownerFilter.value === 'すべて' ? assets.value : assets.value.filter(a => a.owner === ownerFilter.value))
const totalValue = computed(() => filteredAssets.value.reduce((sum, a) => sum + Number(a.latestValue || 0), 0))
const byClass = computed(() => {
  const map = new Map()
  filteredAssets.value.forEach(a => map.set(a.assetClass, (map.get(a.assetClass) || 0) + Number(a.latestValue || 0)))
  return [...map.entries()].sort((a, b) => b[1] - a[1])
})
const money = value => `${Number(value || 0).toLocaleString('ja-JP')}円`
const ratio = value => totalValue.value ? Math.round(value / totalValue.value * 100) : 0

async function loadAssets() {
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await fetch(`${GAS_URL}?list=assetList`)
    const data = await response.json()
    if (!Array.isArray(data)) throw new Error(data.details || data.error || '資産データを取得できませんでした。')
    assets.value = data
  } catch (error) {
    errorMessage.value = `資産一覧を読み込めませんでした。${error.message}`
  } finally { loading.value = false }
}

function openNew() { editingId.value = ''; form.value = emptyAsset(); showForm.value = true; successMessage.value = '' }
function openEdit(asset) {
  editingId.value = asset.assetId
  form.value = { ...emptyAsset(), ...asset, initialValue: '' }
  showForm.value = true
  successMessage.value = ''
}

async function post(data) {
  const body = new URLSearchParams(data)
  const response = await fetch(GAS_URL, { method: 'POST', body })
  return response.json()
}

async function saveAsset() {
  if (!form.value.assetName.trim()) { errorMessage.value = '資産名を入力してください。'; return }
  saving.value = true; errorMessage.value = ''; successMessage.value = ''
  try {
    const result = await post({ mode: 'assetSave', assetId: editingId.value, ...form.value })
    if (result.status !== 'ok') throw new Error(result.message || '登録に失敗しました。')
    showForm.value = false
    successMessage.value = editingId.value ? '資産情報を更新しました。' : '資産を登録しました。'
    await loadAssets()
  } catch (error) { errorMessage.value = error.message }
  finally { saving.value = false }
}

function openValuation(asset) {
  valuationForm.value = { assetId: asset.assetId, valuationDate: new Date().toISOString().slice(0, 10), valueJpy: asset.latestValue ?? '', currency: asset.currency || 'JPY', foreignValue: '', fxRate: '', quantity: '', unitPrice: '', costBasis: '', source: '手入力' }
  showValuation.value = true; errorMessage.value = ''; successMessage.value = ''
}
async function saveValuation() {
  saving.value = true; errorMessage.value = ''; successMessage.value = ''
  try {
    const result = await post({ mode: 'assetValuationAdd', ...valuationForm.value })
    if (result.status !== 'ok') throw new Error(result.message || '評価額を保存できませんでした。')
    showValuation.value = false; successMessage.value = '評価額を記録しました。'
    await loadAssets()
  } catch (error) { errorMessage.value = error.message }
  finally { saving.value = false }
}

onMounted(loadAssets)
</script>

<template>
  <main class="asset-page">
    <header class="asset-header">
      <div><p class="eyebrow">ASSET MANAGEMENT</p><h1>資産管理</h1><p class="sub-title">保有資産と評価額をまとめて管理</p></div>
      <button class="primary-btn" @click="openNew">＋ 資産を登録</button>
    </header>

    <div v-if="errorMessage" class="notice error" role="alert">{{ errorMessage }}</div>
    <div v-if="successMessage" class="notice success" role="status">{{ successMessage }}</div>

    <section class="asset-total-card">
      <div class="owner-switch" aria-label="所有者で絞り込み">
        <button v-for="owner in ['すべて','雅ちゃん','和くん']" :key="owner" :class="{ selected: ownerFilter === owner }" @click="ownerFilter = owner">{{ owner }}</button>
      </div>
      <p class="total-label">登録資産の評価額合計</p>
      <p class="total-value">{{ money(totalValue) }}</p>
      <p class="total-note">最新の評価額が登録されている資産の合計</p>
    </section>

    <section class="asset-section">
      <div class="section-heading"><h2>資産配分</h2><span>{{ byClass.length }}分類</span></div>
      <div v-if="byClass.length" class="allocation-list">
        <div v-for="([name, value]) in byClass" :key="name" class="allocation-row">
          <div class="allocation-label"><span>{{ name }}</span><strong>{{ money(value) }}</strong></div>
          <div class="allocation-track"><div class="allocation-fill" :style="{ width: `${ratio(value)}%` }"></div></div>
          <small>{{ ratio(value) }}%</small>
        </div>
      </div>
      <p v-else class="empty-state">資産を登録すると、ここに資産配分が表示されます。</p>
    </section>

    <section class="asset-section">
      <div class="section-heading"><h2>資産一覧</h2><button class="text-btn" @click="loadAssets" :disabled="loading">再読み込み ↻</button></div>
      <p v-if="loading" class="empty-state">読み込み中…</p>
      <p v-else-if="!filteredAssets.length" class="empty-state">まだ資産が登録されていません。右上の「資産を登録」から追加できます。</p>
      <div v-else class="asset-list">
        <article v-for="asset in filteredAssets" :key="asset.assetId" class="asset-card">
          <div class="asset-card-top"><div><span class="asset-class">{{ asset.assetClass }} · {{ asset.detailClass }}</span><h3>{{ asset.assetName }}</h3><p>{{ asset.owner }}<span v-if="asset.institution"> ・ {{ asset.institution }}</span></p></div><button class="more-btn" @click="openEdit(asset)" aria-label="資産情報を編集">編集</button></div>
          <div class="asset-value-row"><div><small>最新評価額</small><strong>{{ asset.latestValue == null ? '未登録' : money(asset.latestValue) }}</strong></div><button class="outline-btn" @click="openValuation(asset)">評価額を記録</button></div>
          <div class="asset-meta"><span>通貨：{{ asset.currency || 'JPY' }}</span><span>評価日：{{ asset.valuationDate || '未記録' }}</span><span>状態：{{ asset.status || '保有中' }}</span></div>
        </article>
      </div>
    </section>

    <div v-if="showForm" class="modal-backdrop" @click.self="showForm = false">
      <form class="asset-modal" @submit.prevent="saveAsset">
        <div class="modal-heading"><h2>{{ editingId ? '資産情報の編集' : '資産の新規登録' }}</h2><button type="button" class="close-btn" @click="showForm = false">×</button></div>
        <label>資産名<input v-model="form.assetName" required maxlength="100" placeholder="例：松井証券 NISA オルカン" /></label>
        <div class="form-grid">
          <label>資産クラス<select v-model="form.assetClass"><option>現金・預金</option><option>投資信託</option><option>国内株式</option><option>外国株式</option><option>債券</option><option>REIT</option><option>金</option><option>保険</option><option>その他</option></select></label>
          <label>詳細分類<input v-model="form.detailClass" placeholder="例：定期預金" /></label>
          <label>所有者<select v-model="form.owner"><option>雅ちゃん</option><option>和くん</option><option>共有</option><option>その他</option></select></label>
          <label>資金の由来<input v-model="form.source" placeholder="例：給与・貯蓄、相続" /></label>
          <label>金融機関<input v-model="form.institution" placeholder="例：松井証券" /></label>
          <label>口座区分<input v-model="form.accountType" placeholder="例：NISA成長投資枠" /></label>
          <label>通貨<select v-model="form.currency"><option value="JPY">JPY（円）</option><option value="USD">USD（米ドル）</option><option value="EUR">EUR（ユーロ）</option><option value="GBP">GBP（ポンド）</option><option value="その他">その他</option></select></label>
          <label>取得日<input v-model="form.acquisitionDate" type="date" /></label>
          <label>管理開始日<input v-model="form.managementStartDate" type="date" /></label>
          <label>初期評価額（円）<input v-model="form.initialValue" type="number" min="0" step="1" placeholder="任意" /></label>
        </div>
        <label>備考<textarea v-model="form.note" rows="2" placeholder="必要なメモ" /></label>
        <div class="modal-actions"><button type="button" class="cancel-btn" @click="showForm = false">キャンセル</button><button class="primary-btn" type="submit" :disabled="saving">{{ saving ? '保存中…' : '保存する' }}</button></div>
      </form>
    </div>

    <div v-if="showValuation" class="modal-backdrop" @click.self="showValuation = false">
      <form class="asset-modal compact-modal" @submit.prevent="saveValuation">
        <div class="modal-heading"><h2>評価額を記録</h2><button type="button" class="close-btn" @click="showValuation = false">×</button></div>
        <label>評価日<input v-model="valuationForm.valuationDate" type="date" required /></label>
        <label>評価額（円）<input v-model="valuationForm.valueJpy" type="number" min="0" step="1" required /></label>
        <div class="form-grid">
          <label>通貨<select v-model="valuationForm.currency"><option value="JPY">JPY</option><option value="USD">USD</option><option value="EUR">EUR</option><option value="GBP">GBP</option></select></label>
          <label>外貨評価額<input v-model="valuationForm.foreignValue" type="number" step="any" /></label>
          <label>為替レート<input v-model="valuationForm.fxRate" type="number" step="any" /></label>
          <label>保有数量<input v-model="valuationForm.quantity" type="number" step="any" /></label>
          <label>単価<input v-model="valuationForm.unitPrice" type="number" step="any" /></label>
          <label>取得原価<input v-model="valuationForm.costBasis" type="number" min="0" step="1" /></label>
        </div>
        <div class="modal-actions"><button type="button" class="cancel-btn" @click="showValuation = false">キャンセル</button><button class="primary-btn" type="submit" :disabled="saving">{{ saving ? '保存中…' : '記録する' }}</button></div>
      </form>
    </div>
  </main>
</template>

<style scoped>
.asset-page{max-width:900px;margin:0 auto;padding:22px 18px 110px;color:#51483f}.asset-header{display:flex;justify-content:space-between;align-items:center;gap:14px;margin-bottom:20px}.asset-header h1{font-size:30px;letter-spacing:0;margin:2px 0;color:#40372f;font-weight:700}.eyebrow{font-size:11px;letter-spacing:1.6px;color:#a58a68;font-weight:700}.sub-title{font-size:13px;color:#8d8175}.primary-btn{border:0;border-radius:10px;background:#b58b45;color:white;padding:11px 16px;font-weight:700;cursor:pointer;white-space:nowrap}.primary-btn:disabled{opacity:.55}.asset-total-card{background:#f6f0e5;border:1px solid #eadfcf;border-radius:18px;padding:18px 20px;margin-bottom:22px}.owner-switch{display:flex;gap:6px;margin-bottom:18px}.owner-switch button{border:1px solid #ded2c1;background:#fffaf3;color:#766958;padding:6px 13px;border-radius:20px;font-size:12px}.owner-switch button.selected{background:#80694c;color:#fff;border-color:#80694c}.total-label{font-size:13px;color:#7e7161}.total-value{font-size:30px;font-weight:750;color:#40372f;margin:3px 0}.total-note{font-size:11px;color:#9a8d7d}.asset-section{margin:22px 0}.section-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}.section-heading h2{font-size:18px;font-weight:700;color:#51483f;margin:0}.section-heading>span{font-size:12px;color:#9b8f82}.text-btn{border:0;background:none;color:#967641;font-size:12px;cursor:pointer}.allocation-list{background:#fff;border:1px solid #eee7dc;border-radius:14px;padding:14px}.allocation-row{display:grid;grid-template-columns:1fr 42px;gap:5px 12px;margin:8px 0}.allocation-label{display:flex;justify-content:space-between;font-size:13px}.allocation-label strong{font-variant-numeric:tabular-nums}.allocation-track{height:8px;background:#f0ece5;border-radius:9px;overflow:hidden}.allocation-fill{height:100%;background:#b99a68;border-radius:9px}.allocation-row small{text-align:right;color:#8b7b68;font-size:11px}.empty-state{padding:22px 14px;text-align:center;background:#faf8f4;border:1px dashed #e4dbce;border-radius:12px;color:#928779;font-size:13px}.asset-list{display:grid;gap:11px}.asset-card{border:1px solid #eee7dc;border-radius:14px;padding:15px;background:white}.asset-card-top{display:flex;justify-content:space-between;gap:12px}.asset-class{font-size:11px;color:#9b825d}.asset-card h3{font-size:16px;color:#443b33;margin:3px 0}.asset-card p{font-size:12px;color:#928779}.more-btn,.outline-btn{border:1px solid #d9c9b2;color:#8a704c;background:#fff;border-radius:8px;padding:6px 11px;font-size:12px;align-self:flex-start}.asset-value-row{display:flex;justify-content:space-between;align-items:end;margin:14px 0 10px}.asset-value-row small{display:block;color:#988b7d;font-size:11px}.asset-value-row strong{font-size:19px;color:#463c31;font-variant-numeric:tabular-nums}.asset-meta{display:flex;flex-wrap:wrap;gap:7px 14px;border-top:1px solid #f0ebe4;padding-top:9px;color:#9a8e81;font-size:10px}.notice{padding:10px 13px;border-radius:9px;font-size:12px;margin:10px 0}.notice.error{background:#fff0ed;color:#a13c2e}.notice.success{background:#edf7ef;color:#3e7448}.modal-backdrop{position:fixed;inset:0;background:#211b1680;z-index:1000;display:flex;align-items:center;justify-content:center;padding:14px}.asset-modal{width:min(620px,100%);max-height:90vh;overflow:auto;background:#fffdf9;border-radius:17px;padding:20px;box-shadow:0 15px 50px #0003}.compact-modal{width:min(480px,100%)}.modal-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:15px}.modal-heading h2{font-size:19px;color:#4b4035;margin:0}.close-btn{border:0;background:none;font-size:27px;color:#887b6c}.asset-modal label{display:block;font-size:12px;color:#746758;margin:10px 0}.asset-modal input,.asset-modal select,.asset-modal textarea{display:block;width:100%;box-sizing:border-box;margin-top:5px;border:1px solid #ded5c9;border-radius:8px;padding:10px;background:white;color:#51483f;font:inherit;font-size:14px}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}.modal-actions{display:flex;justify-content:flex-end;gap:9px;margin-top:18px}.cancel-btn{border:1px solid #ddd2c4;border-radius:9px;background:white;color:#786c5e;padding:10px 14px}@media(max-width:560px){.asset-header{align-items:flex-start}.asset-header h1{font-size:26px}.asset-header .primary-btn{font-size:12px;padding:10px}.form-grid{grid-template-columns:1fr}.total-value{font-size:25px}}
</style>
