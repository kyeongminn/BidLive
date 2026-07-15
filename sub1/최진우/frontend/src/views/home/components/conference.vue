<template>
  <div class="card">
    <div class="image-wrapper">
      <span class="status-badge" :class="status === 'OPEN' ? 'open' : 'closed'">
        {{ status === 'OPEN' ? '진행중' : '종료' }}
      </span>
    </div>
    <div class="card-content">
      <div class="card-meta">
        <span v-if="categoryName" class="category">{{ categoryName }}</span>
        <span v-if="hostName" class="host">{{ hostName }}</span>
      </div>
      <span class="title">{{ title }}</span>
      <div class="bottom">
        <span>{{ desc }}</span>
      </div>
    </div>
  </div>
</template>

<style>
.card {
  height: 100%;
  border: 1px solid #ddd;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  background-color: white;
}
.image-wrapper {
  position: relative;
  width: 100%;
  height: 190px;
  background-image: url('../../../assets/images/placeholder.png');
  background-size: cover;
  background-position: center;
}
.image-wrapper .status-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 12px;
  color: white;
}
.image-wrapper .status-badge.open {
  background-color: #67c23a;
}
.image-wrapper .status-badge.closed {
  background-color: #909399;
}
.card-content {
  text-align: left;
  padding: 14px;
}
.card-content .card-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #909399;
  margin-bottom: 6px;
}
.title {
  font-weight: bold;
}
.bottom {
  margin-top: 5px;
  display: -webkit-box;
  word-wrap: break-word;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #606266;
}
/* 테블릿, 모바일의 경우 두 줄 말줄임표시 */
@media (max-width: 1269px) {
  .bottom {
    -webkit-line-clamp: 2;
    height: 42px;
  }
}
/* 데스크탑의 경우 세 줄 말줄임표시 */
@media (min-width: 1270px) {
  .bottom {
    -webkit-line-clamp: 3;
    height: 60px;
  }
}
</style>

<script>
export default {
  name: 'Conference',

  props: {
    title: {
      type: String,
      default: '제목 없음'
    },
    desc: {
      type: String,
      default: ''
    },
    categoryName: {
      type: String,
      default: ''
    },
    hostName: {
      type: String,
      default: ''
    },
    status: {
      type: String,
      default: 'OPEN'
    }
  }
}
</script>
