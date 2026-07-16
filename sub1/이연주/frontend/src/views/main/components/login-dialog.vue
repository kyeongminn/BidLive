<template>
  <el-dialog :model-value="open" title="로그인" width="min(440px, 92vw)" destroy-on-close @close="close">
    <el-form label-position="top" @submit.prevent="submit">
      <el-form-item label="아이디" :error="touched.id ? errors.id : ''">
        <el-input v-model.trim="form.id" maxlength="16" autocomplete="username" @blur="touched.id = true" />
      </el-form-item>
      <el-form-item label="비밀번호" :error="touched.password ? errors.password : ''">
        <el-input v-model="form.password" type="password" maxlength="30" show-password autocomplete="current-password" @blur="touched.password = true" @keyup.enter="submit" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button type="primary" :disabled="!isValid" :loading="loading" @click="submit">로그인</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useStore } from 'vuex'
import { ElMessage } from 'element-plus'

const props = defineProps({ open: Boolean })
const emit = defineEmits(['close', 'success'])
const store = useStore()
const loading = ref(false)
const form = reactive({ id: '', password: '' })
const touched = reactive({ id: false, password: false })
const errors = computed(() => ({
  id: !form.id ? '필수 입력 항목입니다.' : form.id.length > 16 ? '최대 16자까지 입력 가능합니다.' : '',
  password: !form.password ? '필수 입력 항목입니다.' : ''
}))
const isValid = computed(() => !errors.value.id && !errors.value.password)

watch(() => props.open, value => {
  if (value) Object.assign(touched, { id: false, password: false })
})

const close = () => {
  Object.assign(form, { id: '', password: '' })
  emit('close')
}

const submit = async () => {
  Object.assign(touched, { id: true, password: true })
  if (!isValid.value || loading.value) return
  loading.value = true
  try {
    await store.dispatch('accountStore/loginAction', { ...form })
    ElMessage.success('로그인되었습니다.')
    emit('success')
    close()
  } catch (error) {
    ElMessage.error(error.response?.data?.message || '로그인에 실패하였습니다.')
  } finally {
    loading.value = false
  }
}
</script>
