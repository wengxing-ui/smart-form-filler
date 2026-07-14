/**
 * 测试数据生成器 v2
 * 大幅扩充字段覆盖 + 支持自定义规则 + LLM 兜底
 */

// ---- 随机工具 ----
function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// ---- 生成器 ----
const GENERATORS = {

  姓名() {
    const s = '张王李赵刘陈杨黄周吴徐孙马朱胡郭何高林郑罗梁谢宋唐许韩冯邓曹彭曾萧田董潘袁于蒋蔡余杜叶程苏魏吕丁任';
    const n = '伟强磊军勇杰涛明刚华芳敏静丽婷雪琳颖娜霞建国志强志明文博浩然子轩宇轩一鸣天宇浩宇秀英桂英美玲雪梅慧敏晓红';
    return pick(s) + pick(n);
  },

  手机() {
    const pf = ['130','131','132','133','134','135','136','137','138','139','150','151','152','153','155','156','157','158','159','176','177','178','180','181','182','183','184','185','186','187','188','189','191','193','195','196','197','198','199'];
    return pick(pf) + String(rand(10000000, 99999999));
  },

  座机() {
    const areas = ['010','021','020','0755','0571','025','027','028','029','0512'];
    return pick(areas) + '-' + rand(10000000, 99999999);
  },

  身份证() {
    const areas = ['110101','110105','310101','320102','330102','440103','510104','330106','440305','500103'];
    const area = pick(areas);
    const year = String(rand(1970, 2000));
    const month = String(rand(1, 12)).padStart(2, '0');
    const day = String(rand(1, 28)).padStart(2, '0');
    const tail = String(rand(100, 999));
    const check = pick('0123456789X'.split(''));
    return area + year + month + day + tail + check;
  },

  邮箱() {
    const names = ['zhangsan','lisi','wangwu','zhaoliu','chenxiao','test','admin','jack','tom','alice','bob','eva'];
    const domains = ['example.com','test.com','company.cn','corp.com','mail.cn','foxmail.com','qq.com','163.com'];
    return pick(names) + rand(1, 999) + '@' + pick(domains);
  },

  地址() {
    return pick([
      '北京市朝阳区望京街道xxx路88号xx大厦1206室',
      '上海市浦东新区张江高科技园区xxx路666号A座3层',
      '广州市天河区珠江新城xxx路18号xx大厦2001',
      '深圳市南山区科技园xxx路1号xx大厦15层',
      '杭州市西湖区文三路xxx号创业大厦8层',
      '成都市武侯区天府大道xxx号xx国际B座2203',
      '南京市鼓楼区中山北路xxx号xx大厦5层',
      '武汉市洪山区珞喻路xxx号光谷广场A座1608',
      '西安市雁塔区高新路xxx号xx大厦12层',
      '重庆市渝北区新牌坊xxx路55号xx中心7层',
    ]);
  },

  公司() {
    return pick([
      '北京字节跳动科技有限公司','深圳市腾讯计算机系统有限公司','阿里巴巴（中国）有限公司',
      '北京百度网讯科技有限公司','华为技术有限公司','小米科技有限责任公司',
      '京东集团股份有限公司','美团科技有限公司','网易（杭州）网络有限公司',
      '北京科技有限公司','上海信息技术有限公司','广州互联网科技有限公司',
      '深圳创新科技有限公司','杭州数智科技有限公司','成都未来科技有限公司',
    ]);
  },

  金额() { return '¥' + pick(['500.00','1,280.50','3,600.00','8,500.00','12,800.00','25,000.00','99.90','168.00','299.00','1,999.00','5,200.00','15,680.00']); },
  数字() { return String(pick([0,1,2,3,5,8,10,12,15,20,30,50,100])); },
  年龄() { return String(rand(18, 65)); },

  日期() {
    const y = rand(2024, 2026);
    const m = String(rand(1, 12)).padStart(2, '0');
    const d = String(rand(1, 28)).padStart(2, '0');
    return y + '-' + m + '-' + d;
  },

  时间() { return String(rand(8, 22)).padStart(2, '0') + ':' + pick(['00','15','30','45']); },

  银行卡() {
    const pf = ['622202','622203','622208','621700','621098','622848','622700','621226','621288','622262'];
    return pick(pf) + String(rand(1000000000, 9999999999));
  },

  网址() { return pick(['https://www.example.com','https://www.test.com','https://demo.company.cn','https://dev.internal.cn','https://staging.app.cn','https://www.baidu.com']); },

  性别() { return pick(['男', '女']); },

  备注() {
    return pick([
      '这是一条测试备注，用于验证表单提交功能。',
      '请尽快处理，如有问题请联系相关负责人。',
      '已验证数据格式正确，待进一步审核。',
      '测试数据，请忽略。实际环境请使用真实数据。',
      '该记录由自动化测试工具生成。',
    ]);
  },

  // ====== 新增：业务常用字段 ======

  标题() {
    return pick([
      '关于' + rand(2023,2026) + '年度工作总结的报告',
      rand(2023,2026) + '年Q' + rand(1,4) + '季度工作计划',
      '关于推进数字化转型的实施方案',
      '关于加强安全生产管理的通知',
      '关于开展' + pick(['员工培训','产品调研','市场推广','年度审计','系统升级']) + '的通知',
      '测试任务_' + rand(1000, 9999),
      '项目立项申请-' + rand(100, 999) + '号',
    ]);
  },

  活动名称() {
    return pick([
      '双十一全场大促活动',
      '新品上市发布会',
      '周年庆感恩回馈',
      '限时秒杀专场',
      '会员日专属优惠',
      '品牌联合推广活动',
      '社区运营挑战赛',
      '春季焕新季促销',
    ]);
  },

  标签() {
    return pick(['重要','紧急','高优','待审核','草稿','已发布','热门','推荐','置顶','精选',
      '前端','后端','测试','设计','产品','运营',
      '需求','缺陷','改进','优化','重构']);
  },

  类型() {
    return pick(['A类','B类','C类','普通','高级','VIP','企业版','个人版','标准版','旗舰版',
      '收入','支出','转账','退款','充值','提现',
      '新增','修改','删除','查询','导出']);
  },

  状态() {
    return pick(['待处理','处理中','已完成','已关闭','已取消','待审核','已通过','已驳回','草稿','已发布','已下线']);
  },

  部门() {
    return pick(['技术部','产品部','市场部','运营部','财务部','人力资源部','行政部','研发中心','设计部','测试部','销售部','客服部','法务部']);
  },

  职位() {
    return pick(['高级工程师','产品经理','项目经理','技术总监','运营主管','UI设计师','前端开发','后端开发','测试工程师','数据分析师','架构师','部门经理']);
  },

  省份() { return pick(['北京市','上海市','广东省','浙江省','江苏省','四川省','湖北省','湖南省','福建省','山东省','河南省','安徽省','陕西省','重庆市']); },

  城市() { return pick(['北京','上海','广州','深圳','杭州','南京','成都','武汉','长沙','西安','重庆','厦门','青岛','郑州']); },

  颜色() { return pick(['红色','蓝色','绿色','黄色','黑色','白色','紫色','橙色','灰色','粉色']); },

  尺寸() { return pick(['S','M','L','XL','XXL','均码','A4','A3','16:9','4:3']); },

  密码() {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%';
    let pwd = '';
    for (let i = 0; i < 12; i++) pwd += pick(chars);
    return pwd;
  },

  编码() {
    const prefixes = ['TSK','PRJ','ORD','BUG','REQ','DOC','INV','CUS','PROD','TASK'];
    return pick(prefixes) + '-' + rand(2023,2026) + String(rand(1,12)).padStart(2,'0') + String(rand(1,28)).padStart(2,'0') + '-' + String(rand(1,999)).padStart(3,'0');
  },

  IP地址() {
    return rand(10, 192) + '.' + rand(0, 255) + '.' + rand(0, 255) + '.' + rand(1, 254);
  },

  微信号() {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789_';
    let wx = '';
    const len = rand(6, 15);
    for (let i = 0; i < len; i++) wx += pick(chars);
    return wx;
  },

  QQ号() { return String(rand(100000000, 9999999999)); },

  身份证地址() { return pick(['北京市朝阳区','上海市浦东新区','广东省广州市天河区','浙江省杭州市西湖区','四川省成都市武侯区']); },

  长文本() {
    return pick([
      '这是一段较长的测试文本，用于验证多行文本输入框的显示和提交功能。包含中英文混合内容：The quick brown fox jumps over the lazy dog. 数字：1234567890。',
      '测试数据正文。根据业务需求，该字段应支持不少于200字的输入。当前填充内容用以模拟真实用户在表单中填写的详细描述信息，包括但不限于项目背景、预期目标、实施计划和风险评估。',
      'Lorem ipsum dolor sit amet, 这是一段混合测试文本。consectetur adipiscing elit. 用于测试长文本字段的显示效果和数据处理能力。Sed do eiusmod tempor incididunt ut labore.',
    ]);
  },

  _default() { return '测试文本' + rand(1, 999); }
};

// ---- 字段匹配规则（按优先级排列）----

const FIELD_RULES = [

  // ===== 姓名 =====
  { keywords: '姓名,名字,联系人,客户名称,用户名,userName,username,fullName,realName,name,您的名字,称呼,联系人姓名,负责人,经办人'.split(','),
    generator: '姓名', excludes: '公司,企业,单位,部门,产品,商品,项目,品牌,文件,文档,银行,支行,开户行,名称'.split(',') },

  // ===== 手机号 =====
  { keywords: '手机,电话,联系方式,mobile,phone,tel,cellphone,手机号,联系电话,联系手机,phoneno,mobilephone,电话号码,手机号码'.split(','),
    generator: '手机', excludes: '座机,固话,传真,fax,邮箱,email'.split(',') },

  // ===== 座机 =====
  { keywords: '座机,固话,传真,fax,公司电话,办公电话'.split(','),
    generator: '座机', excludes: [] },

  // ===== 身份证 =====
  { keywords: '身份证,证件号,证件号码,idCard,idcard,idNo,idno,identity,公民身份号码,身份号码,身份证号'.split(','),
    generator: '身份证', excludes: [] },

  // ===== 邮箱 =====
  { keywords: '邮箱,email,e-mail,mail,电子邮箱,电子邮件,Email,E-mail,邮件'.split(','),
    generator: '邮箱', excludes: [] },

  // ===== 地址 =====
  { keywords: '地址,详细地址,收货地址,家庭地址,公司地址,住址,address,addr,address1,address2,location,居住地,所在地,发货地址'.split(','),
    generator: '地址', excludes: 'IP,ip,MAC,网址,URL,身份证'.split(',') },

  // ===== 身份证地址 =====
  { keywords: '户籍,籍贯,出生地,户籍地址,户籍所在地'.split(','),
    generator: '身份证地址', excludes: [] },

  // ===== 金额 =====
  { keywords: '金额,价格,单价,总价,报价,工资,薪资,收入,费用,预算,金额,总计,小计,应付,应收,price,amount,money,cost,salary,fee,total,subtotal,payment,balance,元'.split(','),
    generator: '金额', excludes: '数量,个数,件数,人数,日期,年份,年龄,电话,编号,编码'.split(',') },

  // ===== 日期 =====
  { keywords: '日期,时间,创建时间,更新时间,生日,出生日期,入职日期,date,time,birthday,birth,createdAt,updatedAt,createTime,updateTime,开始日期,结束日期,有效期至,签发日期,有效期'.split(','),
    generator: '日期', excludes: '时长,时段,时间段,duration'.split(',') },

  // ===== 时间 =====
  { keywords: '时分,具体时间,时刻,clock,小时,分钟'.split(','),
    generator: '时间', excludes: [] },

  // ===== 年龄 =====
  { keywords: '年龄,age,周岁,岁数'.split(','),
    generator: '年龄', excludes: [] },

  // ===== 公司 =====
  { keywords: '公司,单位,企业,company,corp,organization,org,机构,工作单位,所在单位,供职单位,公司名称,企业名称'.split(','),
    generator: '公司', excludes: [] },

  // ===== 部门 =====
  { keywords: '部门,科室,dept,department,所属部门,所在部门,部门名称'.split(','),
    generator: '部门', excludes: [] },

  // ===== 职位 =====
  { keywords: '职位,职务,岗位,title,job,position,role,职称,工作岗位'.split(','),
    generator: '职位', excludes: [] },

  // ===== 银行卡 =====
  { keywords: '银行卡,卡号,银行账号,bankcard,bankno,bankCard,bank,account,账号,绑定卡号,借记卡,信用卡,储蓄卡'.split(','),
    generator: '银行卡', excludes: '开户行,支行名称,开户银行,银行名称,银行'.split(',') },

  // ===== 网址 =====
  { keywords: '网址,链接,url,URL,website,主页,官网,博客,个人主页,主页地址,网站,站点'.split(','),
    generator: '网址', excludes: [] },

  // ===== 性别 =====
  { keywords: '性别,sex,gender,称谓,称呼,先生女士'.split(','),
    generator: '性别', excludes: [] },

  // ===== 备注 =====
  { keywords: '备注,说明,备注说明,补充说明,其他,remark,note,memo,description,desc,comment,其他说明,补充,留言,附言,备注信息,附加说明'.split(','),
    generator: '备注', excludes: [] },

  // ==================== 新增业务字段规则 ====================

  // ===== 标题 =====
  { keywords: '标题,主题,名称,title,subject,topic,标题名称,文章标题,任务名称,项目名称,任务标题,通知标题,公告标题'.split(','),
    generator: '标题', excludes: '公司,企业,单位,部门,商品,产品,文件'.split(',') },

  // ===== 活动名称 =====
  { keywords: '活动,活动名称,活动主题,event,campaign,promotion,活动标题,营销活动'.split(','),
    generator: '活动名称', excludes: [] },

  // ===== 标签 =====
  { keywords: '标签,标记,tag,label,分类标签,关键词,keyword'.split(','),
    generator: '标签', excludes: [] },

  // ===== 类型 =====
  { keywords: '类型,类别,分类,type,category,kind,种类,业务类型,费用类型,收支类型'.split(','),
    generator: '类型', excludes: '文件,文档,身份证,证件,日期,时间'.split(',') },

  // ===== 状态 =====
  { keywords: '状态,status,state,流程状态,处理状态,审核状态,当前状态'.split(','),
    generator: '状态', excludes: [] },

  // ===== 省份 =====
  { keywords: '省份,省,province,所在省,所属省份'.split(','),
    generator: '省份', excludes: [] },

  // ===== 城市 =====
  { keywords: '城市,市,city,所在城市,所属城市,市级'.split(','),
    generator: '城市', excludes: ['省份', '省'] },

  // ===== 颜色 =====
  { keywords: '颜色,色彩,color,色调,色系'.split(','),
    generator: '颜色', excludes: [] },

  // ===== 尺寸 =====
  { keywords: '尺寸,规格,型号,size,spec,尺码,大小尺寸,产品规格'.split(','),
    generator: '尺寸', excludes: [] },

  // ===== 密码 =====
  { keywords: '密码,password,pwd,pass,passwd,pin,支付密码,登录密码,新密码,确认密码,原密码'.split(','),
    generator: '密码', excludes: [] },

  // ===== 编码 =====
  { keywords: '编码,编号,单号,code,no,number,订单号,工单号,任务号,流水号,单据号,申请编号,业务编号'.split(','),
    generator: '编码', excludes: '手机,电话,身份证,银行卡,日期,年龄,数量,金额'.split(',') },

  // ===== IP地址 =====
  { keywords: 'IP,ip,IP地址,ip地址,ipAddr'.split(','),
    generator: 'IP地址', excludes: [] },

  // ===== 微信号 =====
  { keywords: '微信,微信号,wechat,weixin,wx'.split(','),
    generator: '微信号', excludes: [] },

  // ===== QQ号 =====
  { keywords: 'QQ,qq,QQ号,qq号,QQ号码'.split(','),
    generator: 'QQ号', excludes: [] },

  // ===== 长文本 =====
  { keywords: '描述,内容,正文,详情,body,content,detail,text,介绍,说明,详细描述,详细内容,主要内容,文章内容,需求描述,问题描述'.split(','),
    generator: '长文本', excludes: '备注,标题,名称,公司'.split(',') },

  // ===== 数字（优先级最低）=====
  { keywords: '数量,个数,人数,件数,num,count,qty,quantity,序号,排序,顺序,排名,等级,级别,评分,分数,门牌号,楼层'.split(','),
    generator: '数字', excludes: [] },
];

// ---- 匹配逻辑 ----

/**
 * 收集一个输入框的所有文本线索
 */
function getFieldClues(el) {
  const clues = [];

  // label 文字
  if (el.labels && el.labels.length > 0) {
    clues.push(el.labels[0].textContent.trim());
  }

  // placeholder
  if (el.placeholder) clues.push(el.placeholder);

  // name 属性
  if (el.name) clues.push(el.name);

  // id 属性
  if (el.id) clues.push(el.id);

  // aria-label
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel) clues.push(ariaLabel);

  // data-field / data-name
  const dataField = el.getAttribute('data-field');
  if (dataField) clues.push(dataField);

  // 关联的 label（for 属性）
  if (el.id) {
    const label = document.querySelector('label[for="' + el.id + '"]');
    if (label) clues.push(label.textContent.trim());
  }

  // 父元素文本（常见表单布局容器）
  const parent = el.closest('.form-item, .form-group, .el-form-item, .ant-form-item, .ant-row, .form-field, .field, .input-group, td, .cell, .form-line, .form-row');
  if (parent) {
    const text = parent.textContent.replace(/\s+/g, ' ').trim();
    const clean = el.placeholder ? text.replace(el.placeholder, '') : text;
    if (clean.length < 100) clues.push(clean);
  }

  return clues.join(' ').replace(/\s+/g, ' ');
}

/**
 * 匹配生成器。先查自定义规则，再查内置规则，都不中返回 null
 */
function matchGenerator(clueText, customRules) {
  if (!clueText) return null;
  const lower = clueText.toLowerCase();

  // 第一层：自定义规则优先
  if (customRules && customRules.length > 0) {
    for (const rule of customRules) {
      if (!rule.keywords) continue;
      const kws = Array.isArray(rule.keywords) ? rule.keywords : rule.keywords.split(',');
      const matched = kws.some(kw => lower.includes(kw.trim().toLowerCase()));
      if (matched) return { name: rule.generator || 'custom', value: rule.value || rule.text, isCustom: true };
    }
  }

  // 第二层：内置规则
  for (const rule of FIELD_RULES) {
    const excluded = rule.excludes && rule.excludes.some(ex => lower.includes(ex.toLowerCase()));
    if (excluded) continue;
    const matched = rule.keywords.some(kw => lower.includes(kw.toLowerCase()));
    if (matched) return { name: rule.generator };
  }

  return null;
}

/**
 * 为单个 input 生成填充值
 * @param {Element} el
 * @param {Array} customRules - 用户自定义规则
 * @param {Object} llmConfig - { enabled, apiKey, apiUrl, model }
 */
function generateValue(el, customRules, llmConfig, fieldCache) {
  const clues = getFieldClues(el);

  // 第一层：自定义规则（固定值，最高优先级）
  const customMatch = matchGenerator(clues, customRules);
  if (customMatch && customMatch.isCustom) {
    return { value: customMatch.value, matched: '自定义', clues };
  }

  // 第二层：内置规则
  const ruleMatch = matchGenerator(clues, customRules);
  if (ruleMatch && !ruleMatch.isCustom && GENERATORS[ruleMatch.name]) {
    return { value: GENERATORS[ruleMatch.name](), matched: ruleMatch.name, clues };
  }

  // 第三层：AI 缓存（AI 填过的字段，秒级命中）
  const cacheMatch = matchCachedValue(clues, fieldCache);
  if (cacheMatch) {
    return { value: cacheMatch.value, matched: '缓存', clues };
  }

  // 根据 input type 给默认值
  if (el.type === 'number' || el.type === 'range') {
    return { value: GENERATORS['数字'](), matched: '数字', clues };
  }
  if (el.type === 'email') {
    return { value: GENERATORS['邮箱'](), matched: '邮箱', clues };
  }
  if (el.type === 'url') {
    return { value: GENERATORS['网址'](), matched: '网址', clues };
  }
  if (el.type === 'tel') {
    return { value: GENERATORS['手机'](), matched: '手机', clues };
  }

  // 未命中：留给 AI 处理
  return { value: null, matched: null, clues };
}

/**
 * 为一个 select 选择非空选项
 */
function selectOption(el) {
  const options = Array.from(el.options).filter(o => o.value && o.value !== '');
  if (options.length === 0) return null;

  // 过滤掉占位选项
  const real = options.filter(o =>
    !o.text.includes('请选择') &&
    !o.text.includes('--') &&
    !o.text.includes('不限') &&
    !o.text.includes('全部')
  );
  const pool = real.length > 0 ? real : options;
  const isMulti = el.multiple;

  if (isMulti) {
    // 多选：随机选 1~3 个
    const count = Math.min(rand(1, 3), pool.length);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, count);
    return {
      values: selected.map(o => o.value),
      text: selected.map(o => o.text).join(', '),
      multi: true,
    };
  }

  // 单选：随机选一个
  const chosen = pick(pool);
  return { value: chosen.value, text: chosen.text };
}

/**
 * 检测是否为自定义下拉组件（Ant Design / Element UI 等）
 */
function isCustomSelect(el) {
  const parent = el.closest([
    '.ant-select',           // Ant Design
    '.el-select',            // Element UI
    '.arco-select',          // Arco Design
    '[class*="Select"]',     // React Select 等
    '[class*="select"]',     // 通用
    '[role="listbox"]',      // ARIA listbox
  ].join(','));
  return !!parent;
}

/**
 * 检测自定义下拉是否为多选
 */
function isCustomMultiSelect(el) {
  const parent = el.closest([
    '.ant-select-multiple',
    '.el-select--multiple',
    '[class*="multi"]',
    '[class*="Multi"]',
  ].join(','));
  if (parent) return true;
  // 检查 aria-multiselectable
  const listbox = el.closest('[role="listbox"]');
  return listbox && listbox.getAttribute('aria-multiselectable') === 'true';
}

// ---- AI 结果缓存 ----

/**
 * 标准化线索文本用于缓存匹配
 */
function normalizeClues(text) {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * 在缓存中查找匹配的值
 * @param {string} clueText - 字段线索
 * @param {Array} fieldCache - 缓存列表 [{clues, value, hits}]
 * @returns {object|null}
 */
function matchCachedValue(clueText, fieldCache) {
  if (!clueText || !fieldCache || !fieldCache.length) return null;

  const norm = normalizeClues(clueText);
  if (norm.length < 2) return null;

  // 收集所有匹配的缓存条目
  const matches = [];
  for (const entry of fieldCache) {
    const entryNorm = normalizeClues(entry.clues || '');
    if (norm.includes(entryNorm) || entryNorm.includes(norm)) {
      matches.push({ entry, len: entryNorm.length });
    }
  }
  if (matches.length === 0) return null;

  // 15% 概率跳过缓存，让 AI 生成新值，增加多样性
  if (matches.some(m => m.len >= 4) && Math.random() < 0.15) return null;

  // 按匹配长度降序，从前 3 个最佳匹配中随机选一个
  matches.sort((a, b) => b.len - a.len);
  const pool = matches.slice(0, Math.min(3, matches.length));
  const chosen = pick(pool);
  return { value: chosen.entry.value, cacheKey: chosen.entry.clues };
}

/**
 * 生成缓存条目（AI 返回后调用）
 * @param {string} clues - 字段线索
 * @param {string} value - AI 生成的值
 * @param {Array} existingCache - 现有缓存
 * @returns {Array} 更新后的缓存
 */
function addToCache(clues, value, existingCache) {
  if (!clues || !value) return existingCache;
  const cache = [...(existingCache || [])];
  const norm = normalizeClues(clues);

  // 查找是否已存在相同线索+相同值的条目
  const sameIdx = cache.findIndex(e => normalizeClues(e.clues) === norm && e.value === value);
  if (sameIdx >= 0) {
    cache[sameIdx].hits = (cache[sameIdx].hits || 0) + 1;
    cache[sameIdx].updatedAt = Date.now();
  } else {
    // 查找同线索但不同值的条目数
    const sameClueCount = cache.filter(e => normalizeClues(e.clues) === norm).length;
    if (sameClueCount >= 3) {
      // 同线索已有 3 个不同值，替换最旧的那个
      const oldest = cache
        .map((e, i) => ({ e, i }))
        .filter(x => normalizeClues(x.e.clues) === norm)
        .sort((a, b) => (a.e.createdAt || 0) - (b.e.createdAt || 0));
      cache.splice(oldest[0].i, 1);
    }
    cache.push({ clues: norm, value, hits: 1, createdAt: Date.now() });
  }

  // 按命中次数排序，超过 300 条删最旧的
  cache.sort((a, b) => (b.hits || 0) - (a.hits || 0));
  if (cache.length > 300) cache.length = 300;

  return cache;
}
