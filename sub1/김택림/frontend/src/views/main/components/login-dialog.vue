<template>
  <div v-if="state.dialogVisible" class="login-dialog-overlay">
    <div class="login-dialog" v-loading="state.isLoading">
      <div class="login-dialog-header">
        <h3>로그인</h3>
        <button class="close-btn" type="button" aria-label="닫기" @click="handleClose">&times;</button>
      </div>

      <form ref="loginForm" @submit.prevent="clickLogin">
        <div class="form-group">
          <label for="login-id">아이디</label>
          <input id="login-id" v-model="state.form.id" type="text" autocomplete="username" @input="validate" />
          <span v-if="errors.id" class="error">{{ errors.id }}</span>
        </div>
        <div class="form-group">
          <label for="login-password">비밀번호</label>
          <input id="login-password" v-model="state.form.password" type="password" autocomplete="current-password" @input="validate" />
          <span v-if="errors.password" class="error">{{ errors.password }}</span>
        </div>
        <div class="dialog-footer">
          <button type="submit" class="btn-primary" :disabled="!isFormValid || state.isLoading">로그인</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useStore } from 'vuex'

export default {
  name: 'LoginDialog',

  props: {
    open: {
      type: Boolean,
      default: false
    }
  },

  setup(props, { emit }) {
    const store = useStore()
    const loginForm = ref(null)
    const state = reactive({
      form: { id: '', password: '' },
      dialogVisible: props.open,
      isLoading: false
    })
    const errors = reactive({ id: '', password: '' })
    const isFormValid = computed(() => Boolean(state.form.id.trim() && state.form.password))

    watch(() => props.open, newValue => {
      state.dialogVisible = newValue
    })

    const validate = () => {
      errors.id = state.form.id.trim() ? '' : '필수 입력 항목입니다.'
      errors.password = state.form.password ? '' : '필수 입력 항목입니다.'
      return isFormValid.value
    }

    const clickLogin = async () => {
      if (!validate()) return

      state.isLoading = true
      try {
        await store.dispatch('accountStore/loginAction', {
          id: state.form.id,
          password: state.form.password
        })
        handleClose()
      } catch (error) {
        const message = error.response?.data?.message || error.response?.data?.errorMessage || '로그인에 실패하였습니다.'
        ElMessage.error(message)
      } finally {
        state.isLoading = false
      }
    }

    const handleClose = () => {
      state.form.id = ''
      state.form.password = ''
      errors.id = ''
      errors.password = ''
      emit('closeLoginDialog')
    }

    return { state, errors, loginForm, isFormValid, validate, clickLogin, handleClose }
  }
}
</script>

<style>
.login-dialog-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(0, 0, 0, 0.5); display: flex; justify-content: center; align-items: center; }
.login-dialog { background: white; padding: 20px; width: min(400px, calc(100vw - 40px)); border-radius: 8px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1); }
.login-dialog-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.close-btn { background: none; border: none; font-size: 24px; cursor: pointer; }
.form-group { margin-bottom: 20px; }
.form-group label { display: block; margin-bottom: 5px; }
.form-group input { box-sizing: border-box; width: 100%; padding: 8px 10px; border: 1px solid #ccc; border-radius: 4px; }
.error { color: #f56c6c; font-size: 12px; margin-top: 5px; display: block; }
.dialog-footer { text-align: center; }
.btn-primary { background-color: #409eff; color: white; padding: 10px 20px; border: none; border-radius: 4px; cursor: pointer; }
.btn-primary:disabled { cursor: not-allowed; opacity: 0.5; }
</style>
