<template>
  <div v-if="state.dialogVisible" class="register-dialog-overlay">
    <div class="register-dialog" v-loading="state.isLoading">
      <div class="register-dialog-header">
        <h3>회원가입</h3>
        <button class="close-btn" type="button" aria-label="닫기" @click="handleClose">&times;</button>
      </div>

      <form ref="registerForm" @submit.prevent="clickRegister">
        <div class="form-group">
          <label for="department">소속</label>
          <input id="department" v-model="state.form.department" type="text" autocomplete="organization" @blur="validate" />
          <span v-if="errors.department" class="error">{{ errors.department }}</span>
        </div>

        <div class="form-group">
          <label for="position">직책</label>
          <input id="position" v-model="state.form.position" type="text" autocomplete="organization-title" @blur="validate" />
          <span v-if="errors.position" class="error">{{ errors.position }}</span>
        </div>

        <div class="form-group">
          <label for="name">이름</label>
          <input id="name" v-model="state.form.name" type="text" autocomplete="name" @blur="validate" />
          <span v-if="errors.name" class="error">{{ errors.name }}</span>
        </div>

        <div class="form-group">
          <label for="register-id">아이디</label>
          <div class="id-field">
            <input id="register-id" v-model="state.form.id" type="text" autocomplete="username" @blur="validate" />
            <button type="button" :disabled="state.isCheckingId || !isIdFormatValid" @click="checkIdDuplicate">
              {{ state.isCheckingId ? '확인 중...' : '중복 확인' }}
            </button>
          </div>
          <span v-if="errors.id" class="error">{{ errors.id }}</span>
          <span v-else-if="state.isIdChecked" class="success">사용 가능한 아이디입니다.</span>
        </div>

        <div class="form-group">
          <label for="register-password">비밀번호</label>
          <input id="register-password" v-model="state.form.password" type="password" autocomplete="new-password" @blur="validate" />
          <span v-if="errors.password" class="error">{{ errors.password }}</span>
        </div>

        <div class="form-group">
          <label for="password-confirm">비밀번호 확인</label>
          <input id="password-confirm" v-model="state.form.passwordConfirm" type="password" autocomplete="new-password" @blur="validate" />
          <span v-if="errors.passwordConfirm" class="error">{{ errors.passwordConfirm }}</span>
        </div>

        <div class="dialog-footer">
          <button type="submit" class="btn-primary" :disabled="!isFormValid || state.isLoading">가입하기</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { requestCheckId, requestRegister } from '../../../common/api/userAPI'

export default {
  name: 'RegisterDialog',

  props: {
    open: {
      type: Boolean,
      default: false
    }
  },

  setup(props, { emit }) {
    const registerForm = ref(null)
    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/
    const state = reactive({
      form: {
        department: '',
        position: '',
        name: '',
        id: '',
        password: '',
        passwordConfirm: ''
      },
      dialogVisible: props.open,
      isIdChecked: false,
      isCheckingId: false,
      isLoading: false
    })
    const errors = reactive({
      department: '',
      position: '',
      name: '',
      id: '',
      password: '',
      passwordConfirm: ''
    })

    const isIdFormatValid = computed(() => (
      state.form.id.trim().length > 0 && state.form.id.length <= 16
    ))
    const isFormValid = computed(() => (
      state.form.department.length <= 30 &&
      state.form.position.length <= 30 &&
      state.form.name.length <= 30 &&
      isIdFormatValid.value &&
      state.isIdChecked &&
      state.form.password.length >= 9 &&
      state.form.password.length <= 16 &&
      passwordRegex.test(state.form.password) &&
      state.form.passwordConfirm === state.form.password
    ))

    watch(() => props.open, newValue => {
      state.dialogVisible = newValue
    })
    watch(() => state.form.id, () => {
      state.isIdChecked = false
      errors.id = ''
    })

    const validate = () => {
      errors.department = state.form.department.length > 30 ? '최대 30자까지 입력 가능합니다.' : ''
      errors.position = state.form.position.length > 30 ? '최대 30자까지 입력 가능합니다.' : ''
      errors.name = state.form.name.length > 30 ? '최대 30자까지 입력 가능합니다.' : ''

      if (!state.form.id.trim()) errors.id = '필수 입력 항목입니다.'
      else if (state.form.id.length > 16) errors.id = '최대 16자까지 입력 가능합니다.'
      else if (!state.isIdChecked) errors.id = '아이디 중복 확인을 해주세요.'
      else errors.id = ''

      if (!state.form.password) errors.password = '필수 입력 항목입니다.'
      else if (state.form.password.length < 9) errors.password = '최소 9글자 입력해야 합니다.'
      else if (state.form.password.length > 16) errors.password = '최대 16자까지 입력 가능합니다.'
      else if (!passwordRegex.test(state.form.password)) errors.password = '비밀번호는 영문, 숫자, 특수문자가 조합되어야 합니다.'
      else errors.password = ''

      if (!state.form.passwordConfirm) errors.passwordConfirm = '필수 입력 항목입니다.'
      else if (state.form.passwordConfirm !== state.form.password) errors.passwordConfirm = '비밀번호가 일치하지 않습니다.'
      else errors.passwordConfirm = ''

      return Object.values(errors).every(error => !error) && isFormValid.value
    }

    const checkIdDuplicate = async () => {
      if (!isIdFormatValid.value) {
        validate()
        return
      }

      state.isCheckingId = true
      try {
        const { data } = await requestCheckId(state.form.id)
        const duplicate = typeof data === 'boolean'
          ? data
          : Boolean(data.exists ?? data.duplicate ?? data.isDuplicate ?? data.available === false)
        state.isIdChecked = !duplicate
        errors.id = duplicate ? '이미 존재하는 아이디입니다.' : ''
      } catch {
        state.isIdChecked = false
        ElMessage.error('아이디 중복 확인에 실패하였습니다.')
      } finally {
        state.isCheckingId = false
      }
    }

    const clickRegister = async () => {
      if (!validate()) return

      state.isLoading = true
      try {
        await requestRegister({
          department: state.form.department || null,
          position: state.form.position || null,
          name: state.form.name || null,
          id: state.form.id,
          password: state.form.password
        })
        handleClose()
        ElMessage.success('회원가입이 완료되었습니다.')
      } catch {
        ElMessage.error('회원가입에 실패하였습니다.')
      } finally {
        state.isLoading = false
      }
    }

    const handleClose = () => {
      Object.keys(state.form).forEach(key => { state.form[key] = '' })
      Object.keys(errors).forEach(key => { errors[key] = '' })
      state.isIdChecked = false
      emit('closeRegisterDialog')
    }

    return { state, errors, registerForm, isIdFormatValid, isFormValid, validate, checkIdDuplicate, clickRegister, handleClose }
  }
}
</script>

<style>
.register-dialog-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(0, 0, 0, 0.5); display: flex; justify-content: center; align-items: center; }
.register-dialog { background: white; padding: 20px; width: min(400px, calc(100vw - 40px)); max-height: calc(100vh - 40px); overflow-y: auto; border-radius: 8px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1); }
.register-dialog-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.close-btn { background: none; border: none; font-size: 24px; cursor: pointer; }
.form-group { margin-bottom: 16px; }
.form-group label { display: block; margin-bottom: 5px; }
.form-group input { box-sizing: border-box; width: 100%; padding: 8px 10px; border: 1px solid #ccc; border-radius: 4px; }
.id-field { display: flex; gap: 8px; }
.id-field input { flex: 1; }
.id-field button { white-space: nowrap; }
.error, .success { display: block; margin-top: 5px; font-size: 12px; }
.error { color: #f56c6c; }
.success { color: #67c23a; }
.dialog-footer { text-align: center; }
.btn-primary { background-color: #409eff; color: white; padding: 10px 20px; border: none; border-radius: 4px; cursor: pointer; }
.btn-primary:disabled, .id-field button:disabled { cursor: not-allowed; opacity: 0.5; }
</style>
