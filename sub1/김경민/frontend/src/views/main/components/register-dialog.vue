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
          <label for="register-user-id">아이디</label>
          <div class="input-with-button">
            <input type="text" id="register-user-id" v-model="state.form.userId" autocomplete="off" />
            <button
              type="button"
              class="btn-check-duplicate"
              :disabled="!state.form.userId || !!errors.userId"
              @click="clickCheckDuplicate">중복 확인</button>
          </div>
          <span v-if="errors.userId" class="error">{{ errors.userId }}</span>
          <span v-else-if="state.userIdCheck === 'duplicate'" class="error">이미 존재하는 아이디입니다.</span>
          <span v-else-if="state.userIdCheck === 'available'" class="success">사용 가능한 아이디입니다.</span>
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
          <button type="submit" class="btn-primary" :disabled="!state.isValid">가입하기</button>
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
  z-index: 100;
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
.register-dialog .input-with-button {
  display: flex;
  align-items: center;
  gap: 8px;
}
.register-dialog .input-with-button input {
  flex: 1;
}
.register-dialog .btn-check-duplicate {
  padding: 8px 12px;
  border: 1px solid #409eff;
  color: #409eff;
  background-color: white;
  border-radius: 4px;
  cursor: pointer;
  white-space: nowrap;
}
.register-dialog .btn-check-duplicate:disabled {
  border-color: #ccc;
  color: #ccc;
  cursor: not-allowed;
}
</style>

<script>
import { reactive, watch, computed, nextTick } from 'vue'
import { ElMessageBox } from 'element-plus'
import { requestSignup, requestCheckUserId } from '../../../common/api/accountAPI'

export default {
  name: 'RegisterDialog',

  props: {
    open: {
      type: Boolean,
      default: false
    }
  },

  setup(props, { emit }) {
    const state = reactive({
      form: {
        department: '',
        position: '',
        name: '',
        userId: '',
        password: '',
        passwordConfirm: ''
      },
      dialogVisible: props.open,
      loading: false,
      userIdCheck: 'none',
      isValid: computed(() => {
        return (
          !errors.department &&
          !errors.position &&
          !errors.name &&
          !!state.form.userId &&
          !errors.userId &&
          state.userIdCheck === 'available' &&
          !!state.form.password &&
          !errors.password &&
          !!state.form.passwordConfirm &&
          !errors.passwordConfirm
        )
      })
    })

    const errors = reactive({
      department: '',
      position: '',
      name: '',
      userId: '',
      password: '',
      passwordConfirm: ''
    })

    watch(() => props.open, (newVal) => {
      state.dialogVisible = newVal
    })

    const validateMax30 = value =>
      value && value.length > 30 ? '최대 30자까지 입력 가능합니다.' : ''

    watch(() => state.form.department, (value) => {
      errors.department = validateMax30(value)
    })
    watch(() => state.form.position, (value) => {
      errors.position = validateMax30(value)
    })
    watch(() => state.form.name, (value) => {
      errors.name = validateMax30(value)
    })

    watch(() => state.form.userId, (value) => {
      state.userIdCheck = 'none'
      if (!value) {
        errors.userId = '필수 입력 항목입니다.'
      } else if (value.length > 16) {
        errors.userId = '최대 16자까지 입력 가능합니다.'
      } else {
        errors.userId = ''
      }
    })

    const validatePassword = (value) => {
      if (!value) {
        return '필수 입력 항목입니다.'
      }
      if (value.length < 9) {
        return '최소 9글자 입력해야 합니다.'
      }
      if (value.length > 16) {
        return '최대 16자까지 입력 가능합니다.'
      }
      const hasLetter = /[a-zA-Z]/.test(value)
      const hasNumber = /[0-9]/.test(value)
      const hasSpecial = /[^a-zA-Z0-9]/.test(value)
      if (!hasLetter || !hasNumber || !hasSpecial) {
        return '비밀번호는 영문, 숫자, 특수문자가 조합되어야 합니다.'
      }
      return ''
    }

    watch(() => state.form.password, (value) => {
      errors.password = validatePassword(value)
      if (state.form.passwordConfirm) {
        errors.passwordConfirm =
          state.form.passwordConfirm === value ? '' : '비밀번호가 일치하지 않습니다.'
      }
    })
    watch(() => state.form.passwordConfirm, (value) => {
      if (!value) {
        errors.passwordConfirm = '필수 입력 항목입니다.'
      } else if (value !== state.form.password) {
        errors.passwordConfirm = '비밀번호가 일치하지 않습니다.'
      } else {
        errors.passwordConfirm = ''
      }
    })

    const clickCheckDuplicate = async () => {
      if (!state.form.userId || errors.userId) {
        return
      }
      try {
        await requestCheckUserId(state.form.userId)
        state.userIdCheck = 'available'
      } catch (error) {
        if (error.response?.status === 409) {
          state.userIdCheck = 'duplicate'
        } else if (error.response?.status === 404) {
          state.userIdCheck = 'available'
        } else {
          ElMessageBox.alert('아이디 중복 확인에 실패하였습니다.', '알림')
        }
      }
    }

    const clickRegister = async () => {
      if (!state.isValid) {
        return
      }
      state.loading = true
      try {
        await requestSignup({
          department: state.form.department,
          position: state.form.position,
          name: state.form.name,
          userId: state.form.userId,
          password: state.form.password
        })
        state.loading = false
        handleClose()
        ElMessageBox.alert('회원가입이 완료되었습니다.', '알림')
      } catch (error) {
        state.loading = false
        ElMessageBox.alert('회원가입에 실패하였습니다.', '알림')
      }
    }

    const resetForm = () => {
      state.form.department = ''
      state.form.position = ''
      state.form.name = ''
      state.form.userId = ''
      state.form.password = ''
      state.form.passwordConfirm = ''
      state.userIdCheck = 'none'
      nextTick(() => {
        Object.keys(errors).forEach(key => {
          errors[key] = ''
        })
      })
    }

    const handleClose = () => {
      resetForm()
      emit('closeRegisterDialog')
    }

    return { state, errors, clickCheckDuplicate, clickRegister, handleClose }
  }
}
</script>
