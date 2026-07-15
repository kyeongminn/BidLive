<template>
  <div v-if="state.dialogVisible" class="profile-dialog-overlay">
    <div class="profile-dialog" v-loading="state.loading">
      <div class="profile-dialog-header">
        <h3>내 정보</h3>
        <button class="close-btn" @click="handleClose">&times;</button>
      </div>
      <form @submit.prevent="clickSave">
        <div class="form-group">
          <label>아이디</label>
          <input type="text" :value="user && user.user_id" disabled />
        </div>
        <div class="form-group">
          <label for="profile-department">소속</label>
          <input type="text" id="profile-department" v-model="state.form.department" autocomplete="off" />
          <span v-if="errors.department" class="error">{{ errors.department }}</span>
        </div>
        <div class="form-group">
          <label for="profile-position">직책</label>
          <input type="text" id="profile-position" v-model="state.form.position" autocomplete="off" />
          <span v-if="errors.position" class="error">{{ errors.position }}</span>
        </div>
        <div class="form-group">
          <label for="profile-name">이름</label>
          <input type="text" id="profile-name" v-model="state.form.name" autocomplete="off" />
          <span v-if="errors.name" class="error">{{ errors.name }}</span>
        </div>
        <div class="dialog-footer">
          <button type="button" class="btn-danger" @click="clickWithdraw">회원 탈퇴</button>
          <button type="submit" class="btn-primary" :disabled="!isValid">저장</button>
        </div>
      </form>
    </div>
  </div>
</template>

<style>
.profile-dialog-overlay {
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
.profile-dialog {
  background: white;
  padding: 20px;
  width: 400px;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
  position: relative;
}
.profile-dialog-header {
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
.form-group input:disabled {
  background-color: #f5f5f5;
  color: #909399;
}
.error {
  color: red;
  font-size: 12px;
  margin-top: 5px;
  display: block;
}
.dialog-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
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
.btn-danger {
  background: none;
  border: none;
  color: #f56c6c;
  cursor: pointer;
  padding: 10px 0;
}
</style>

<script>
import { reactive, computed, watch } from 'vue'
import { useStore } from 'vuex'
import { ElMessageBox } from 'element-plus'
import { validateOptionalText30 } from '../../../common/validators'

export default {
  name: 'ProfileDialog',

  props: {
    open: {
      type: Boolean,
      default: false
    }
  },

  emits: ['closeProfileDialog'],

  setup (props, { emit }) {
    const store = useStore()
    const user = computed(() => store.getters['accountStore/getUser'])

    const state = reactive({
      form: { department: '', position: '', name: '' },
      loading: false,
      dialogVisible: props.open
    })

    const errors = reactive({ department: '', position: '', name: '' })

    watch(() => props.open, (newVal) => {
      state.dialogVisible = newVal
      if (newVal && user.value) {
        state.form.department = user.value.department || ''
        state.form.position = user.value.position || ''
        state.form.name = user.value.name || ''
        errors.department = ''
        errors.position = ''
        errors.name = ''
      }
    })

    watch(() => state.form.department, (value) => { errors.department = validateOptionalText30(value) })
    watch(() => state.form.position, (value) => { errors.position = validateOptionalText30(value) })
    watch(() => state.form.name, (value) => { errors.name = validateOptionalText30(value) })

    const isValid = computed(() => !errors.department && !errors.position && !errors.name)

    const clickSave = async () => {
      if (!isValid.value) {
        return
      }
      state.loading = true
      try {
        await store.dispatch('accountStore/updateProfileAction', {
          department: state.form.department,
          position: state.form.position,
          name: state.form.name
        })
        state.loading = false
        handleClose()
        ElMessageBox.alert('정보가 수정되었습니다.', '알림', { confirmButtonText: '확인', type: 'success' })
      } catch (error) {
        state.loading = false
        ElMessageBox.alert('정보 수정에 실패하였습니다.', '알림', { confirmButtonText: '확인', type: 'error' })
      }
    }

    const clickWithdraw = async () => {
      try {
        await ElMessageBox.confirm('정말 탈퇴하시겠습니까? 생성한 방과 회의 이력이 모두 삭제됩니다.', '회원 탈퇴', {
          confirmButtonText: '탈퇴',
          cancelButtonText: '취소',
          type: 'warning'
        })
      } catch (error) {
        return
      }
      state.loading = true
      try {
        await store.dispatch('accountStore/deleteAccountAction')
      } catch (error) {
        state.loading = false
        ElMessageBox.alert('회원 탈퇴에 실패하였습니다.', '알림', { confirmButtonText: '확인', type: 'error' })
      }
    }

    const handleClose = () => {
      emit('closeProfileDialog')
    }

    return { state, errors, user, isValid, clickSave, clickWithdraw, handleClose }
  }
}
</script>
