<template>
  <el-dialog :model-value="open" title="회원가입" width="min(520px, 94vw)" destroy-on-close @close="close">
    <el-form label-position="top" class="register-form" @submit.prevent="submit">
      <div class="form-grid">
        <el-form-item label="소속" :error="touched.department ? errors.department : ''">
          <el-input v-model="form.department" maxlength="31" @blur="touched.department = true" />
        </el-form-item>
        <el-form-item label="직책" :error="touched.position ? errors.position : ''">
          <el-input v-model="form.position" maxlength="31" @blur="touched.position = true" />
        </el-form-item>
      </div>
      <el-form-item label="이름" :error="touched.name ? errors.name : ''">
        <el-input v-model="form.name" maxlength="31" @blur="touched.name = true" />
      </el-form-item>
      <el-form-item label="아이디" :error="touched.id ? errors.id : ''">
        <div class="id-row">
          <el-input v-model.trim="form.id" maxlength="17" @input="resetIdCheck" @blur="touched.id = true" />
          <el-button :disabled="Boolean(errors.id) || checkingId" :loading="checkingId" @click="checkId">중복 확인</el-button>
        </div>
        <p v-if="idCheckMessage" :class="idAvailable ? 'success-message' : 'field-error'">{{ idCheckMessage }}</p>
      </el-form-item>
      <el-form-item label="비밀번호" :error="touched.password ? errors.password : ''">
        <el-input v-model="form.password" type="password" maxlength="17" show-password autocomplete="new-password" @blur="touched.password = true" />
      </el-form-item>
      <el-form-item label="비밀번호 확인" :error="touched.passwordConfirm ? errors.passwordConfirm : ''">
        <el-input v-model="form.passwordConfirm" type="password" maxlength="17" show-password autocomplete="new-password" @blur="touched.passwordConfirm = true" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button type="primary" :disabled="!isValid" :loading="loading" @click="submit">가입하기</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { requestIdAvailability, requestRegister } from '../../../common/api/accountAPI'

defineProps({ open: Boolean })
const emit = defineEmits(['close'])
const form = reactive({ department: '', position: '', name: '', id: '', password: '', passwordConfirm: '' })
const touched = reactive({ department: false, position: false, name: false, id: false, password: false, passwordConfirm: false })
const loading = ref(false)
const checkingId = ref(false)
const idAvailable = ref(false)
const idCheckMessage = ref('')
const passwordPattern = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/

const errors = computed(() => ({
  department: form.department.length > 30 ? '최대 30자까지 입력 가능합니다.' : '',
  position: form.position.length > 30 ? '최대 30자까지 입력 가능합니다.' : '',
  name: form.name.length > 30 ? '최대 30자까지 입력 가능합니다.' : '',
  id: !form.id ? '필수 입력 항목입니다.' : form.id.length > 16 ? '최대 16자까지 입력 가능합니다.' : '',
  password: !form.password ? '필수 입력 항목입니다.' : form.password.length < 9 ? '최소 9글자 입력해야 합니다.' : form.password.length > 16 ? '최대 16자까지 입력 가능합니다.' : !passwordPattern.test(form.password) ? '비밀번호는 영문, 숫자, 특수문자가 조합되어야 합니다.' : '',
  passwordConfirm: !form.passwordConfirm ? '필수 입력 항목입니다.' : form.passwordConfirm !== form.password ? '비밀번호가 일치하지 않습니다.' : ''
}))
const isValid = computed(() => Object.values(errors.value).every(value => !value) && idAvailable.value)

const resetIdCheck = () => {
  idAvailable.value = false
  idCheckMessage.value = ''
}

const checkId = async () => {
  touched.id = true
  if (errors.value.id) return
  checkingId.value = true
  try {
    const { data } = await requestIdAvailability(form.id)
    idAvailable.value = data.available !== false
    idCheckMessage.value = idAvailable.value ? '사용 가능한 아이디입니다.' : '이미 존재하는 아이디입니다.'
  } catch (error) {
    idAvailable.value = false
    idCheckMessage.value = error.response?.data?.message || '중복 확인에 실패하였습니다.'
  } finally {
    checkingId.value = false
  }
}

const close = () => {
  Object.assign(form, { department: '', position: '', name: '', id: '', password: '', passwordConfirm: '' })
  Object.keys(touched).forEach(key => { touched[key] = false })
  resetIdCheck()
  emit('close')
}

const submit = async () => {
  Object.keys(touched).forEach(key => { touched[key] = true })
  if (!isValid.value || loading.value) return
  loading.value = true
  try {
    const payload = { id: form.id, password: form.password, department: form.department, position: form.position, name: form.name }
    await requestRegister(payload)
    close()
    ElMessage.success('회원가입이 완료되었습니다.')
  } catch (error) {
    ElMessage.error(error.response?.data?.message || '회원가입에 실패하였습니다.')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.id-row { display: flex; width: 100%; gap: 8px; }
.success-message, .field-error { width: 100%; margin: 5px 0 0; font-size: 12px; }
.success-message { color: #16803c; }
.field-error { color: #f56c6c; }
@media (max-width: 520px) { .form-grid { grid-template-columns: 1fr; gap: 0; } }
</style>
