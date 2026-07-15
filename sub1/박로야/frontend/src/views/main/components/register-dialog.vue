<template>
  <div v-if="state.dialogVisible" class="register-dialog-overlay">
    <div class="register-dialog" v-loading="state.loading">
      <div class="register-dialog-header">
        <h3>회원가입</h3>
        <button class="close-btn" @click="handleClose">&times;</button>
      </div>
      <form @submit.prevent="clickRegister">
        <div class="form-group">
          <label for="register-department">소속</label>
          <input type="text" id="register-department" v-model="state.form.department" autocomplete="off" />
          <span v-if="errors.department" class="error">{{ errors.department }}</span>
        </div>
        <div class="form-group">
          <label for="register-position">직책</label>
          <input type="text" id="register-position" v-model="state.form.position" autocomplete="off" />
          <span v-if="errors.position" class="error">{{ errors.position }}</span>
        </div>
        <div class="form-group">
          <label for="register-name">이름</label>
          <input type="text" id="register-name" v-model="state.form.name" autocomplete="off" />
          <span v-if="errors.name" class="error">{{ errors.name }}</span>
        </div>
        <div class="form-group">
          <label for="register-id">아이디</label>
          <div class="input-with-button">
            <input type="text" id="register-id" v-model="state.form.id" autocomplete="off" />
            <button type="button" class="btn-secondary" @click="clickCheckDuplicateId">중복 확인</button>
          </div>
          <span v-if="errors.id" class="error">{{ errors.id }}</span>
          <span v-else-if="idCheck.message" class="success">{{ idCheck.message }}</span>
        </div>
        <div class="form-group">
          <label for="register-password">비밀번호</label>
          <input type="password" id="register-password" v-model="state.form.password" autocomplete="off" />
          <span v-if="errors.password" class="error">{{ errors.password }}</span>
        </div>
        <div class="form-group">
          <label for="register-password-confirm">비밀번호 확인</label>
          <input type="password" id="register-password-confirm" v-model="state.form.passwordConfirm" autocomplete="off" />
          <span v-if="errors.passwordConfirm" class="error">{{ errors.passwordConfirm }}</span>
        </div>
        <div class="dialog-footer">
          <button type="submit" class="btn-primary" :disabled="!isValid">가입하기</button>
        </div>
      </form>
    </div>
  </div>
</template>

<style>
.register-dialog-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 10;
}
.register-dialog {
  background: white;
  padding: 20px;
  width: 400px;
  max-height: 90vh;
  overflow-y: auto;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
  position: relative;
}
.register-dialog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}
.close-btn {
  background: none;
  border: none;
  font-size: 24px;
  cursor: pointer;
}
.form-group {
  margin-bottom: 20px;
}
.form-group label {
  display: block;
  margin-bottom: 5px;
}
.form-group input {
  width: calc(100% - 20px);
  padding: 8px 10px;
  border: 1px solid #ccc;
  border-radius: 4px;
}
.input-with-button {
  display: flex;
  gap: 8px;
}
.input-with-button input {
  flex: 1;
}
.btn-secondary {
  padding: 8px 10px;
  border: 1px solid #ccc;
  border-radius: 4px;
  background-color: #f5f5f5;
  cursor: pointer;
  white-space: nowrap;
}
.error {
  color: red;
  font-size: 12px;
  margin-top: 5px;
  display: block;
}
.success {
  color: #67c23a;
  font-size: 12px;
  margin-top: 5px;
  display: block;
}
.dialog-footer {
  text-align: center;
}
.btn-primary {
  background-color: #409eff;
  color: white;
  padding: 10px 20px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
.btn-primary:disabled {
  background-color: #a0cfff;
  cursor: not-allowed;
}
</style>

<script>
import { reactive, computed, watch } from 'vue'
import { useStore } from 'vuex'
import { ElMessageBox } from 'element-plus'
import {
  validateOptionalText30,
  validateUserId,
  validatePassword,
  validatePasswordConfirm
} from '../../../common/validators'

function initialForm () {
  return {
    department: '',
    position: '',
    name: '',
    id: '',
    password: '',
    passwordConfirm: ''
  }
}

export default {
  name: 'RegisterDialog',

  props: {
    open: {
      type: Boolean,
      default: false
    }
  },

  emits: ['closeRegisterDialog'],

  setup (props, { emit }) {
    const store = useStore()

    const state = reactive({
      form: initialForm(),
      loading: false,
      dialogVisible: props.open
    })

    const errors = reactive({
      department: '',
      position: '',
      name: '',
      id: '',
      password: '',
      passwordConfirm: ''
    })

    // 아이디 중복 확인 결과 - checked 이후에만 duplicated 값이 유효
    const idCheck = reactive({
      checked: false,
      duplicated: null,
      message: ''
    })

    const resetDialog = () => {
      state.form = initialForm()
      errors.department = ''
      errors.position = ''
      errors.name = ''
      errors.id = ''
      errors.password = ''
      errors.passwordConfirm = ''
      idCheck.checked = false
      idCheck.duplicated = null
      idCheck.message = ''
    }

    watch(() => props.open, (newVal) => {
      state.dialogVisible = newVal
      if (newVal) {
        resetDialog()
      }
    })

    watch(() => state.form.department, (value) => { errors.department = validateOptionalText30(value) })
    watch(() => state.form.position, (value) => { errors.position = validateOptionalText30(value) })
    watch(() => state.form.name, (value) => { errors.name = validateOptionalText30(value) })
    watch(() => state.form.id, () => {
      // 아이디를 다시 수정하면 중복 확인 결과는 초기화 - 재확인이 필요
      idCheck.checked = false
      idCheck.duplicated = null
      idCheck.message = ''
      errors.id = validateUserId(state.form.id)
    })
    watch(() => state.form.password, (value) => {
      errors.password = validatePassword(value)
      errors.passwordConfirm = validatePasswordConfirm(state.form.passwordConfirm, value)
    })
    watch(() => state.form.passwordConfirm, (value) => {
      errors.passwordConfirm = validatePasswordConfirm(value, state.form.password)
    })

    const isValid = computed(() => {
      return !errors.department && !errors.position && !errors.name &&
        !errors.id && !errors.password && !errors.passwordConfirm &&
        !!state.form.id && !!state.form.password && !!state.form.passwordConfirm &&
        idCheck.checked && idCheck.duplicated === false
    })

    const clickCheckDuplicateId = async () => {
      errors.id = validateUserId(state.form.id)
      if (errors.id) {
        return
      }
      state.loading = true
      try {
        const duplicated = await store.dispatch('accountStore/checkDuplicateIdAction', state.form.id)
        idCheck.checked = true
        idCheck.duplicated = duplicated
        if (duplicated) {
          errors.id = '이미 존재하는 아이디입니다.'
          idCheck.message = ''
        } else {
          errors.id = ''
          idCheck.message = '사용 가능한 아이디입니다.'
        }
      } catch (error) {
        idCheck.checked = false
        idCheck.duplicated = null
        ElMessageBox.alert('아이디 중복 확인에 실패하였습니다.', '알림', { confirmButtonText: '확인', type: 'error' })
      } finally {
        state.loading = false
      }
    }

    const clickRegister = async () => {
      if (!isValid.value) {
        return
      }
      state.loading = true
      try {
        await store.dispatch('accountStore/registerAction', {
          department: state.form.department,
          position: state.form.position,
          name: state.form.name,
          user_id: state.form.id,
          password: state.form.password
        })
        state.loading = false
        handleClose()
        ElMessageBox.alert('회원가입이 완료되었습니다.', '알림', { confirmButtonText: '확인', type: 'success' })
      } catch (error) {
        state.loading = false
        ElMessageBox.alert('회원가입에 실패하였습니다.', '알림', { confirmButtonText: '확인', type: 'error' })
      }
    }

    const handleClose = () => {
      resetDialog()
      emit('closeRegisterDialog')
    }

    return { state, errors, idCheck, isValid, clickCheckDuplicateId, clickRegister, handleClose }
  }
}
</script>
