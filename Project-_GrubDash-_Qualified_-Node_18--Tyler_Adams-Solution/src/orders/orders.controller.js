const path = require("path");
const orders = require(path.resolve("src/data/orders-data"));
const nextId = require("../utils/nextId");

function list(req, res) {
  res.json({ data: orders });
}

function bodyDataHas(propertyName) {
  return function (req, res, next) {
    const { data = {} } = req.body;
    if (data[propertyName] !== undefined && data[propertyName] !== "") {
      return next();
    }
    next({ status: 400, message: `Order must include a ${propertyName}` });
  };
}

function validateDishes(req, res, next) {
  const { data: { dishes } = {} } = req.body;
  
  if (!dishes) {
    return next({ status: 400, message: "Order must include a dish" });
  }
  
  if (!Array.isArray(dishes)) {
    return next({ status: 400, message: "Order must include at least one dish" });
  }
  
  if (dishes.length === 0) {
    return next({ status: 400, message: "Order must include at least one dish" });
  }
  
  dishes.forEach((dish, index) => {
    if (!dish.quantity || !Number.isInteger(dish.quantity) || dish.quantity <= 0) {
      return next({
        status: 400,
        message: `Dish ${index} must have a quantity that is an integer greater than 0`
      });
    }
  });
  
  next();
}

function create(req, res) {
  const { data: { deliverTo, mobileNumber, dishes, status = "pending" } = {} } = req.body;
  
  const newOrder = {
    id: nextId(),
    deliverTo,
    mobileNumber,
    status,
    dishes: dishes.map(dish => ({ ...dish }))
  };
  
  orders.push(newOrder);
  res.status(201).json({ data: newOrder });
}

function orderExists(req, res, next) {
  const { orderId } = req.params;
  const foundOrder = orders.find(order => order.id === orderId);
  
  if (foundOrder) {
    res.locals.order = foundOrder;
    return next();
  }
  
  next({
    status: 404,
    message: `Order does not exist: ${orderId}.`
  });
}

function read(req, res) {
  res.json({ data: res.locals.order });
}

function validateStatus(req, res, next) {
  const { data: { status } = {} } = req.body;
  const validStatuses = ["pending", "preparing", "out-for-delivery", "delivered"];
  
  if (!status || !validStatuses.includes(status)) {
    return next({
      status: 400,
      message: "Order must have a status of pending, preparing, out-for-delivery, delivered"
    });
  }
  
  next();
}

function update(req, res, next) {
  const order = res.locals.order;
  const { data: { id, deliverTo, mobileNumber, dishes, status } = {} } = req.body;
  
  if (id && id !== order.id) {
    return next({
      status: 400,
      message: `Order id does not match route id. Order: ${id}, Route: ${order.id}`
    });
  }
  
  if (order.status === "delivered") {
    return next({
      status: 400,
      message: "A delivered order cannot be changed"
    });
  }
  
  order.deliverTo = deliverTo;
  order.mobileNumber = mobileNumber;
  order.status = status;
  order.dishes = dishes.map(dish => ({ ...dish }));
  
  res.json({ data: order });
}

function destroy(req, res, next) {
  const { order } = res.locals;
  
  if (order.status !== "pending") {
    return next({
      status: 400,
      message: "An order cannot be deleted unless it is pending"
    });
  }
  
  const index = orders.findIndex(ord => ord.id === order.id);
  orders.splice(index, 1);
  
  res.sendStatus(204);
}

module.exports = {
  list,
  create: [
    bodyDataHas("deliverTo"),
    bodyDataHas("mobileNumber"),
    bodyDataHas("dishes"),
    validateDishes,
    create
  ],
  read: [orderExists, read],
  update: [
    orderExists,
    bodyDataHas("deliverTo"),
    bodyDataHas("mobileNumber"),
    bodyDataHas("dishes"),
    bodyDataHas("status"),
    validateDishes,
    validateStatus,
    update
  ],
  delete: [orderExists, destroy]
};