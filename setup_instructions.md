# Supabase 接入指南

为了让您的网页正常连接并使用 Supabase 后端功能，您需要完成以下操作：

## 1. 注册并创建 Supabase 项目
1. 前往 [Supabase 官网](https://supabase.com) 注册并登录（完全免费）。
2. 点击 **"New Project"**，选择一个合适的地区，设置数据库密码（请牢记，后续配置也可能用到），等待项目创建完成（大概需要几分钟）。

## 2. 获取 API 密钥并填入代码
1. 项目创建完成后，进入左侧菜单的 **Project Settings -> API**。
2. 找到 **Project URL**（类似于 `https://xxx.supabase.co`） 和 **Project API Keys** 下的 `anon` `public` key。
3. 打开您代码仓库中的 `js/config.js` 文件，将这两个值分别填入：
   ```javascript
   export const SUPABASE_URL = '你的 Project URL';
   export const SUPABASE_ANON_KEY = '你的 anon key';
   ```

## 3. 设置用户并关闭公开注册
1. 在 Supabase 后台左侧菜单，进入 **Authentication** -> **Providers** -> 确保 Email 是开启的。
2. 在 **Authentication** -> **Providers** -> **Email** 中，关闭 "Confirm email"（禁用邮箱验证，为了方便测试），并关闭 "Enable signups"（只允许通过后台手动添加用户）。
3. 进入 **Authentication** -> **Users**，点击 **Add user**，输入你的邮箱和密码，创建一个唯一的账号（这个就是您之后登录网页用的账号）。

## 4. 创建数据库表
进入 **SQL Editor**（左侧菜单的 `</>` 图标），点击 "New Query"，粘贴并运行以下 SQL 语句来创建表并开启行级安全策略（RLS）：

```sql
-- 1. 创建 user_state 表（用于保存错题本、分数等整体进度，替代单纯的 localStorage）
create table public.user_state (
  user_id uuid references auth.users not null primary key,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 开启 user_state 的 RLS 策略
alter table public.user_state enable row level security;
create policy "Users can view own state." on user_state for select using (auth.uid() = user_id);
create policy "Users can insert own state." on user_state for insert with check (auth.uid() = user_id);
create policy "Users can update own state." on user_state for update using (auth.uid() = user_id);

-- 2. 创建 quiz_records 表（用于每次闯关后的记录持久化，方便您在后台查看）
create table public.quiz_records (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  subject text not null, -- 'math', 'chinese', 'english'
  level_id text not null, -- 关卡标识
  score integer not null, -- 得分
  correct_count integer not null, -- 答对数
  total_count integer not null, -- 总题数
  details jsonb, -- 包含星级、通过状态等详细信息
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 开启 quiz_records 的 RLS 策略
alter table public.quiz_records enable row level security;
create policy "Users can view own records." on quiz_records for select using (auth.uid() = user_id);
create policy "Users can insert own records." on quiz_records for insert with check (auth.uid() = user_id);
-- (注意: 为了保证记录真实性，不给前端 update 权限。如果您要在后台删，直接在 Table Editor 里删即可，不受此影响)
```

## 5. 在后台管理数据
- **查看记录**：进入 Supabase 后台的 **Table Editor**，点击 `quiz_records`，您可以在这里可视化看到该用户的所有闯关记录。
- **删除记录**：直接选中行，点击右键或上方按钮删除。数据仅作为记录，完全独立于前端。

完成以上步骤后，网页打开时会拦截到登录页面。使用您在步骤 3 中创建的账号密码登录，即可正常使用并把数据全部同步到 Supabase！
