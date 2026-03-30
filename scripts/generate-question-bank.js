const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const BANK_PATH = path.join(ROOT, "data", "question-bank.json");
const DOC_PATH = path.join(ROOT, "专业课提问大全.doc");

const SECTION_MAP = new Map([
  ["二、 数据库", "数据库"],
  ["三、 软件工程", "软件工程"],
  ["四、 操作系统", "操作系统"],
  ["五、 数据结构", "数据结构"],
  ["六、 计算机网络", "计算机网络"],
  ["七、 计算机组成原理", "计算机组成原理"],
  ["八、 前沿知识", "前沿知识"],
]);

const STAGE_HINTS = {
  数据库: "建议回答时按“定义/目标 - 关键机制 - 典型场景 - 注意点”组织。",
  软件工程: "建议先交代概念，再讲作用、适用场景和实践价值。",
  操作系统: "优先讲定义、工作机制、核心流程和与相近概念的区别。",
  数据结构: "建议从结构特征、时间复杂度、典型操作和应用场景切入。",
  计算机网络: "建议从协议层次、核心机制、流程时序和应用场景展开。",
  计算机组成原理: "建议从组成、工作过程、性能影响因素和工程意义回答。",
  前沿知识: "建议从定义、核心思想、价值、限制和应用场景回答。",
};

const EXTRA_QUESTIONS = {
  数据库: [
    "什么是主键、外键、候选键和超键？它们之间有什么关系？",
    "数据库索引的作用是什么？为什么索引不是越多越好？",
    "B+树为什么适合作为数据库索引结构？",
    "MySQL 中事务隔离级别有哪些？分别解决了什么问题？",
    "什么是回滚日志和重做日志？它们分别解决什么问题？",
    "行锁和表锁有什么区别？各自适合什么场景？",
    "什么是聚簇索引和非聚簇索引？",
    "为什么慢查询会出现？常见优化思路有哪些？",
    "数据库设计时为什么要避免冗余过高？什么时候又可以适度反范式化？",
    "什么是 MVCC？它为什么能够提升并发性能？",
  ],
  软件工程: [
    "什么是需求变更管理？为什么软件项目需要控制需求变更？",
    "软件测试中的单元测试、集成测试、系统测试和验收测试有什么区别？",
    "为什么软件项目需要版本控制？常见协作流程有哪些？",
    "什么是高内聚低耦合？为什么它是模块设计的重要原则？",
    "什么是敏捷开发中的迭代和用户故事？",
    "什么是技术债务？它会如何影响软件项目后期维护？",
  ],
  操作系统: [
    "用户态和内核态有什么区别？为什么系统要区分这两种状态？",
    "线程切换为什么比进程切换更轻量？",
    "同步与异步、阻塞与非阻塞的区别是什么？",
    "什么是虚拟内存？它解决了什么问题？",
    "为什么会发生缺页中断？缺页中断处理流程大致是什么？",
    "什么是抖动现象？系统如何缓解内存抖动？",
    "页式管理和分段管理有什么区别？",
    "先来先服务、短作业优先、时间片轮转各有什么特点？",
    "什么是优先级反转？可以通过什么方式缓解？",
    "零拷贝的核心思想是什么？",
    "僵尸进程和孤儿进程的区别是什么？",
    "什么是文件控制块？操作系统为什么要维护它？",
  ],
  数据结构: [
    "数组和链表各自适合什么场景？为什么？",
    "什么是循环链表？它和普通链表相比有什么特点？",
    "为什么队列常用于广度优先搜索？",
    "栈为什么适合处理函数调用和递归？",
    "二叉搜索树的性质是什么？查找复杂度受什么影响？",
    "AVL 树和红黑树有什么区别？",
    "什么是最小堆和最大堆？它们常见应用有哪些？",
    "并查集适合解决什么问题？它的核心操作是什么？",
    "拓扑排序适用于什么类型的图？",
    "什么情况下适合使用哈希表而不是树结构？",
    "归并排序为什么稳定？它的额外空间开销来自哪里？",
    "二分查找的前提条件是什么？为什么必须保证有序？",
  ],
  计算机网络: [
    "为什么需要分层设计网络协议？分层带来了哪些好处？",
    "TCP 为什么要保证按序到达？是如何实现的？",
    "为什么 UDP 仍然被大量使用？",
    "什么是滑动窗口？它在 TCP 中起什么作用？",
    "HTTP/1.1、HTTP/2、HTTP/3 的主要差别是什么？",
    "什么是 TLS 握手？它大致解决了哪些安全问题？",
    "为什么会出现粘包和拆包？常见解决思路有哪些？",
    "浏览器缓存一般分哪些层次？",
    "什么是 NAT？它解决了什么问题，又带来了什么限制？",
    "什么是 CDN？为什么它能提升访问速度？",
    "同一个局域网内两台主机通信，大致会经历哪些协议过程？",
    "为什么说 DNS 既重要又可能成为性能瓶颈？",
  ],
  计算机组成原理: [
    "Cache 命中率受哪些因素影响？",
    "局部性原理为什么能支持多级存储体系存在？",
    "为什么主存一般使用 DRAM，而 Cache 常用 SRAM？",
    "浮点数为什么可能产生精度误差？",
    "CPU 指令流水线为什么能提高吞吐率？",
    "结构冒险、数据冒险和控制冒险分别是什么？",
    "总线带宽和总线时钟频率之间有什么关系？",
    "DMA 为什么比中断方式更适合高速设备？",
  ],
  前沿知识: [
    "什么是大模型中的提示工程？为什么它能显著影响输出效果？",
    "什么是检索增强生成 RAG？它适合解决什么问题？",
    "什么是模型幻觉？为什么它在真实应用场景中风险较高？",
    "什么是多模态模型？它和单模态模型相比带来了什么能力提升？",
    "什么是智能体 Agent？它和普通聊天模型相比多了哪些能力？",
    "人工智能在教育、医疗或工业领域应用时最值得关注的风险有哪些？",
  ],
};

function normalizeQuestion(question) {
  return question
    .replace(/（重复）/g, "")
    .replace(/\(重复\)/g, "")
    .replace(/[？?。；：:（）()\s]/g, "")
    .trim();
}

function buildSubtitle(question, category, source) {
  if (question.includes("区别")) {
    return `${source}，适合按“定义、核心差异、适用场景、联系”作答。`;
  }
  if (question.includes("过程") || question.includes("流程") || question.includes("握手")) {
    return `${source}，建议按时序或步骤回答，避免只报结论。`;
  }
  if (question.includes("有哪些") || question.includes("包括哪些")) {
    return `${source}，先总述再分点，最后补典型例子更稳。`;
  }
  if (question.startsWith("什么是") || question.includes("是什么")) {
    return `${source}，先给定义，再讲特点、作用和场景。`;
  }
  return `${source}，${STAGE_HINTS[category] || "建议回答时保持结构清晰。"}`
}

function buildAnswer(question, category) {
  const commonTail = STAGE_HINTS[category] || "建议回答时先下定义，再解释原理与应用场景。";
  if (question.includes("区别")) {
    return `这类题建议按“概念定义 - 核心差异 - 联系 - 场景”四步回答。先分别解释两个概念的定义，再对比它们在目标、实现机制、性能特点或使用场景上的不同，最后补一句它们之间的联系与典型应用。${commonTail}`;
  }
  if (question.includes("过程") || question.includes("流程") || question.includes("握手") || question.includes("处理")) {
    return `这类题不要只背结论，建议按步骤说明：先讲为什么要有这个过程，再按先后顺序说明关键阶段、每一步做了什么以及这样设计的原因，最后补充该流程中的常见问题或优化点。${commonTail}`;
  }
  if (question.includes("有哪些") || question.includes("包括哪些") || question.includes("分类")) {
    return `建议先给出总分类，再按每一类分别说明定义、特点、优缺点和典型应用。回答时不要只报名称，最好补一句“适合什么场景、不适合什么场景”，这样更像真正理解而不是死记。${commonTail}`;
  }
  if (question.startsWith("什么是") || question.includes("是什么")) {
    return `建议按“定义 - 关键特征 - 作用/目标 - 例子”来回答。先用一句话说明这个概念的本质，再解释它和相近概念的区别，最后补一个典型场景或工程应用。${commonTail}`;
  }
  if (question.includes("为什么")) {
    return `这类题重点不是背结果，而是解释原因链路。建议先说结论，再分点说明这样设计背后的目标、代价和收益，最后补充如果不这样做会带来什么问题。${commonTail}`;
  }
  if (question.includes("如何")) {
    return `建议回答时把问题拆成几个步骤：先说目标，再说解决思路，接着给出关键方法或机制，最后补充适用条件和局限。${commonTail}`;
  }
  return `回答这类题时，建议先明确概念或目标，再从机制、特点、优缺点和应用场景几个角度展开，最后补充一个典型例子或常见追问。${commonTail}`;
}

function extractProfessionalQuestions() {
  const raw = execSync(`textutil -convert txt -stdout "${DOC_PATH}"`, { encoding: "utf8" });
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  let currentCategory = null;
  const items = [];
  const seen = new Set();

  for (const line of lines) {
    if (SECTION_MAP.has(line)) {
      currentCategory = SECTION_MAP.get(line);
      continue;
    }
    if (!currentCategory) continue;
    if (/^[一二三四五六七八九十]+、/.test(line)) continue;

    const cleaned = line.replace(/（重复）/g, "").trim();
    if (!cleaned) continue;

    const key = `${currentCategory}:${normalizeQuestion(cleaned)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    items.push({
      category: currentCategory,
      question: cleaned,
      subtitle: buildSubtitle(cleaned, currentCategory, "文档原题"),
      answer: buildAnswer(cleaned, currentCategory),
    });
  }

  for (const [category, questions] of Object.entries(EXTRA_QUESTIONS)) {
    for (const question of questions) {
      const key = `${category}:${normalizeQuestion(question)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        category,
        question,
        subtitle: buildSubtitle(question, category, "高频扩展题"),
        answer: buildAnswer(question, category),
      });
    }
  }

  return items.map((item, index) => ({
    id: `p${index + 1}`,
    ...item,
  }));
}

function main() {
  const bank = JSON.parse(fs.readFileSync(BANK_PATH, "utf8"));
  const professional = extractProfessionalQuestions();
  bank.professional = professional;
  fs.writeFileSync(BANK_PATH, JSON.stringify(bank, null, 2) + "\n");

  const categoryCount = professional.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + 1;
    return acc;
  }, {});

  console.log("Generated professional questions:", professional.length);
  console.log(categoryCount);
}

main();
