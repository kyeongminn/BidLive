<template>
  <div class="card">
    <div class="image-wrapper">
      <div class="skeleton-image"></div>
    </div>
    <div class="card-content">
      <span class="title">{{ conference.title }}</span>
      <div class="meta">
        <span class="category">{{ conference.categoryName }}</span>
        <span>방장 {{ conference.ownerName }}</span>
        <span>참여자 {{ conference.participantCount }}명</span>
      </div>
      <div class="bottom">
        <span>{{ conference.description }}</span>
      </div>
    </div>
  </div>
</template>

<style>
.card {
  margin: 0;
  height: 100%;
  box-sizing: border-box;
  border: 1px solid #ddd;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  background-color: white;
}
.image-wrapper {
  width: 100%;
  height: 190px;
  background-image: url('../../../assets/images/placeholder.png');
  background-size: cover; /* Ensures the image covers the entire div */
  background-position: center; /* Centers the image */
}
@keyframes pulse {
  0% {
    background-color: #e0e0e0;
  }
  50% {
    background-color: #f0f0f0;
  }
  100% {
    background-color: #e0e0e0;
  }
}
.card-content {
  text-align: left;
  padding: 14px;
}
.title {
  font-weight: bold;
}
.card-content .meta {
  margin-top: 6px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #909399;
}
.card-content .meta .category {
  padding: 1px 8px;
  border-radius: 10px;
  background-color: #ecf5ff;
  color: #409eff;
}
.bottom {
  margin-top: 5px;
  display: -webkit-box;
  word-wrap: break-word;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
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
    conference: {
      type: Object,
      default: () => ({
        title: '제목',
        description: '설명',
        categoryName: '기타',
        ownerName: '',
        participantCount: 0
      })
    }
  }
}
</script>
