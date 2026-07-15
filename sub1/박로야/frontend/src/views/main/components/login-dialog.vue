<template>
  <div v-if="state.dialogVisible" class="login-dialog-overlay">
    <div class="login-dialog" v-loading="state.loading">
      <div class="login-dialog-header">
        <h3>로그인</h3>
        <button class="close-btn" @click="handleClose">&times;</button>
      </div>
      <form @submit.prevent="clickLogin">
        <div class="form-group">
          <label for="login-id">아이디</label>
          <input type="text" id="login-id" v-model="state.form.id" autocomplete="off" />
          <span v-if="errors.id" class="error">{{ errors.id }}</span>
        </div>
        <div class="form-group">
          <label for="login-password">비밀번호</label>
          <input type="password" id="login-password" v-model="state.form.password" autocomplete="off" />
          <span v-if="errors.password" class="error">{{ errors.password }}</span>
        </div>
        <div class="dialog-footer">
          <button type="submit" class="btn-primary" :disabled="!isValid">로그인</button>
        </div>
      </form>
    </div>
  </div>
</template>

<style>
.login-dialog-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
}
.login-dialog {
  background: white;
  padding: 20px;
  width: 400px;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
  position: relative;
}
.login-dialog-header {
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
.error {
  color: red;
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
import { validateRequired } from '../../../common/validators'

export default {
  name: 'LoginDialog',

  props: {
    open: {
      type: Boolean,
      default: false
    }
  },

  emits: ['closeLoginDialog'],

  setup(props, { emit }) {
    const store = useStore()

    const state = reactive({
      form: {
        id: '',
        password: ''
      },
      loading: false,
      dialogVisible: props.open
    })

    const errors = reactive({
      id: '',
      password: ''
    })

    watch(() => props.open, (newVal) => {
      state.dialogVisible = newVal
      if (newVal) {
        state.form.id = ''
        state.form.password = ''
        errors.id = ''
        errors.password = ''
      }
    })

    // 아이디, 비밀번호 입력 시 마다 유효성 체크
    watch(() => state.form.id, (value) => {
      errors.id = validateRequired(value)
    })
    watch(() => state.form.password, (value) => {
      errors.password = validateRequired(value)
    })

    const isValid = computed(() => {
      return !errors.id && !errors.password && !!state.form.id && !!state.form.password
    })

    const clickLogin = async () => {
      if (!isValid.value) {
        return
      }
      state.loading = true
      try {
        await store.dispatch('accountStore/loginAction', { id: state.form.id, password: state.form.password })
        state.loading = false
        handleClose()
      } catch (error) {
        state.loading = false
        const message = (error.response && error.response.data && error.response.data.message) || '로그인에 실패하였습니다.'
        ElMessageBox.alert(message, '알림', { confirmButtonText: '확인', type: 'error' })
      }
    }

    const handleClose = () => {
      state.form.id = ''
      state.form.password = ''
      emit('closeLoginDialog')
    }

    return { state, errors, isValid, clickLogin, handleClose }
  }
}
</script>
